import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db.js'
import { assignablePeople, visibleTargets } from '../lib/access.js'
import { audit } from '../lib/audit.js'
import { startOfDayInIndia, today } from '../lib/dates.js'
import { badRequest } from '../lib/errors.js'
import { optionalMoney, wholeNumber } from '../lib/fields.js'
import { actorOf, requireAny, type Actor } from '../middleware/auth.js'
import { Prisma } from '../generated/prisma/client.js'

export const targetsRouter = Router()

/** "2026-12" → the first day of that month, as date columns store it. */
export const monthSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Choose a month.')
  .refine((value) => value >= '2020-01' && value <= '2100-12', 'Choose a month.')
  .transform((value) => new Date(`${value}-01`))

export const thisMonth = () => today().toISOString().slice(0, 7)
const nextMonth = (month: Date) => new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 1))

/** The moments a month begins and ends in India. */
export const monthRange = (month: Date) => ({ gte: startOfDayInIndia(month), lt: startOfDayInIndia(nextMonth(month)) })

/** Rupee targets and order values are hidden from someone who sees them only as Team Leader (DEC-020). */
const seesAmounts = (actor: Actor, userId: string) =>
  actor.permissions.has('targets.manage') || actor.permissions.has('reports.view') || userId === actor.id

/** Visits, orders and order value of each person in a month. Cancelled orders do not count. */
export async function progressFor(userIds: string[], month: Date) {
  if (userIds.length === 0) return new Map<string, { visits: number; orders: number; orderValue: Prisma.Decimal }>()
  const range = monthRange(month)
  const [visits, orders] = await Promise.all([
    db.visit.groupBy({ by: ['mrId'], where: { mrId: { in: userIds }, checkinAt: range }, _count: { _all: true } }),
    db.order.groupBy({
      by: ['mrId'],
      where: { mrId: { in: userIds }, placedAt: range, status: { not: 'CANCELLED' } },
      _count: { _all: true },
      _sum: { total: true },
    }),
  ])
  const result = new Map(userIds.map((id) => [id, { visits: 0, orders: 0, orderValue: new Prisma.Decimal(0) }]))
  for (const v of visits) result.get(v.mrId)!.visits = v._count._all
  for (const o of orders) {
    const row = result.get(o.mrId)!
    row.orders = o._count._all
    row.orderValue = o._sum.total ?? new Prisma.Decimal(0)
  }
  return result
}

const percent = (done: number, target: number) => (target > 0 ? Math.min(999, Math.round((done / target) * 100)) : null)

targetsRouter.get('/', requireAny('targets.own', 'targets.team', 'targets.manage', 'reports.view'), async (req, res) => {
  const actor = actorOf(req)
  const monthText = z.string().catch(thisMonth()).parse(req.query.month)
  const parsed = monthSchema.safeParse(monthText)
  const month = parsed.success ? parsed.data : monthSchema.parse(thisMonth())
  const targets = await db.target.findMany({
    where: { AND: visibleTargets(actor), month },
    include: { user: { select: { id: true, fullName: true } }, setBy: { select: { fullName: true } } },
    orderBy: { user: { fullName: 'asc' } },
  })
  const progress = await progressFor(targets.map((t) => t.userId), month)
  res.json({
    month: month.toISOString().slice(0, 7),
    targets: targets.map((t) => {
      const done = progress.get(t.userId)!
      const amounts = seesAmounts(actor, t.userId)
      return {
        id: t.id,
        user: t.user,
        setBy: t.setBy.fullName,
        visits: { target: t.visits, done: done.visits, percent: percent(done.visits, t.visits) },
        orders: done.orders,
        ...(amounts && {
          orderValue: {
            target: t.orderValue?.toFixed(2) ?? null,
            done: done.orderValue.toFixed(2),
            percent: t.orderValue ? percent(done.orderValue.toNumber(), t.orderValue.toNumber()) : null,
          },
        }),
      }
    }),
  })
})

targetsRouter.get('/people', requireAny('targets.manage'), async (req, res) => {
  const actor = actorOf(req)
  const people = await db.user.findMany({
    where: { ...assignablePeople(actor, 'targets'), roles: { none: { role: { key: 'ADMIN' } } } },
    select: { id: true, fullName: true },
    orderBy: { fullName: 'asc' },
  })
  res.json({ people })
})

const setSchema = z.object({
  userId: z.uuid('Choose the employee.'),
  month: monthSchema,
  visits: wholeNumber(0, 100_000),
  orderValue: optionalMoney,
})

/** Sets (or changes) one person's target for one month. */
targetsRouter.put('/', requireAny('targets.manage'), async (req, res) => {
  const actor = actorOf(req)
  const data = setSchema.parse(req.body)
  const person = await db.user.findFirst({ where: { id: data.userId, AND: assignablePeople(actor, 'targets') } })
  if (!person) throw badRequest('Please check the highlighted fields.', { userId: 'You cannot set a target for this person.' })
  await db.$transaction(async (tx) => {
    const target = await tx.target.upsert({
      where: { userId_month: { userId: data.userId, month: data.month } },
      create: { ...data, setById: actor.id },
      update: { visits: data.visits, orderValue: data.orderValue, setById: actor.id },
    })
    await audit(tx, actor.id, 'target.set', target.id, {
      userId: data.userId,
      month: data.month.toISOString().slice(0, 7),
      visits: data.visits,
      orderValue: data.orderValue,
    })
  })
  res.json({ ok: true })
})
