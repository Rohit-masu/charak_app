import { Router, type Response } from 'express'
import { z } from 'zod'
import { db } from '../db.js'
import { addDays, dateSchema, daysBetween, startOfDayInIndia, today, toDateString } from '../lib/dates.js'
import { badRequest } from '../lib/errors.js'
import { requireAny } from '../middleware/auth.js'
import { Prisma } from '../generated/prisma/client.js'
import { orderNo } from './orders.js'

export const reportsRouter = Router()

const MAX_DAYS = 366
const ZERO = new Prisma.Decimal(0)

const rangeSchema = z.object({
  from: dateSchema.optional().catch(undefined),
  to: dateSchema.optional().catch(undefined),
})

/** A date range in India; the last 30 days when not given. */
function rangeOf(query: unknown) {
  const { from = addDays(today(), -29), to = today() } = rangeSchema.parse(query)
  if (from > to) throw badRequest('The start date must be before the end date.')
  if (daysBetween(from, to) >= MAX_DAYS) throw badRequest(`Choose at most ${MAX_DAYS} days.`)
  return { from, to, moments: { gte: startOfDayInIndia(from), lt: startOfDayInIndia(addDays(to, 1)) } }
}

reportsRouter.get('/summary', requireAny('reports.view'), async (req, res) => {
  const { from, to, moments } = rangeOf(req.query)
  const live = { placedAt: moments, status: { not: 'CANCELLED' as const } }

  const [orders, byStatus, received, outstanding, visits, newDoctors, pendingDoctors, startedToday, products, people] =
    await Promise.all([
      db.order.aggregate({ where: live, _count: { _all: true }, _sum: { total: true } }),
      db.order.groupBy({ by: ['status'], where: { placedAt: moments }, _count: { _all: true } }),
      db.payment.aggregate({ where: { receivedOn: { gte: from, lte: to } }, _sum: { amount: true } }),
      db.$queryRaw<{ due: Prisma.Decimal | null }[]>`
        SELECT SUM(total - paid_amount) AS due FROM orders WHERE status <> 'CANCELLED'`,
      db.visit.count({ where: { checkinAt: moments } }),
      db.doctor.count({ where: { createdAt: moments } }),
      db.doctor.count({ where: { status: 'PENDING' } }),
      db.attendance.count({ where: { day: today() } }),
      db.orderItem.groupBy({
        by: ['productId', 'productName', 'packSize'],
        where: { order: live },
        _sum: { qty: true, lineTotal: true },
        orderBy: { _sum: { qty: 'desc' } },
        take: 8,
      }),
      db.user.findMany({
        where: { OR: [{ visits: { some: { checkinAt: moments } } }, { orders: { some: { placedAt: moments } } }] },
        select: { id: true, fullName: true },
        orderBy: { fullName: 'asc' },
      }),
    ])

  const ids = people.map((p) => p.id)
  const [visitsBy, ordersBy, paidBy] = await Promise.all([
    db.visit.groupBy({ by: ['mrId'], where: { mrId: { in: ids }, checkinAt: moments }, _count: { _all: true } }),
    db.order.groupBy({ by: ['mrId'], where: { mrId: { in: ids }, ...live }, _count: { _all: true }, _sum: { total: true } }),
    db.$queryRaw<{ mr_id: string; paid: Prisma.Decimal }[]>`
      SELECT o.mr_id, SUM(p.amount) AS paid FROM payments p JOIN orders o ON o.id = p.order_id
      WHERE p.received_on BETWEEN ${toDateString(from)}::date AND ${toDateString(to)}::date GROUP BY o.mr_id`,
  ])
  const visitMap = new Map(visitsBy.map((v) => [v.mrId, v._count._all]))
  const orderMap = new Map(ordersBy.map((o) => [o.mrId, o]))
  const paidMap = new Map(paidBy.map((p) => [p.mr_id, p.paid]))

  // One row per day, for the charts.
  const [dailyOrders, dailyVisits] = await Promise.all([
    db.$queryRaw<{ day: Date; value: Prisma.Decimal; count: bigint }[]>`
      SELECT (placed_at AT TIME ZONE 'Asia/Kolkata')::date AS day, SUM(total) AS value, COUNT(*) AS count
      FROM orders WHERE status <> 'CANCELLED' AND placed_at >= ${moments.gte} AND placed_at < ${moments.lt}
      GROUP BY 1`,
    db.$queryRaw<{ day: Date; count: bigint }[]>`
      SELECT (checkin_at AT TIME ZONE 'Asia/Kolkata')::date AS day, COUNT(*) AS count
      FROM visits WHERE checkin_at >= ${moments.gte} AND checkin_at < ${moments.lt} GROUP BY 1`,
  ])
  const orderDays = new Map(dailyOrders.map((d) => [toDateString(d.day), d]))
  const visitDays = new Map(dailyVisits.map((d) => [toDateString(d.day), Number(d.count)]))
  const days = Array.from({ length: daysBetween(from, to) + 1 }, (_, i) => {
    const day = toDateString(addDays(from, i))
    return { day, orderValue: (orderDays.get(day)?.value ?? ZERO).toFixed(2), orders: Number(orderDays.get(day)?.count ?? 0), visits: visitDays.get(day) ?? 0 }
  })

  res.json({
    from: toDateString(from),
    to: toDateString(to),
    orders: { count: orders._count._all, value: (orders._sum.total ?? ZERO).toFixed(2) },
    byStatus: Object.fromEntries(byStatus.map((s) => [s.status, s._count._all])),
    received: (received._sum.amount ?? ZERO).toFixed(2),
    outstanding: (outstanding[0]?.due ?? ZERO).toFixed(2),
    visits,
    newDoctors,
    pendingDoctors,
    startedToday,
    topProducts: products.map((p) => ({
      productId: p.productId,
      name: `${p.productName} ${p.packSize}`.trim(),
      qty: p._sum.qty ?? 0,
      value: (p._sum.lineTotal ?? ZERO).toFixed(2),
    })),
    people: people.map((p) => ({
      id: p.id,
      fullName: p.fullName,
      visits: visitMap.get(p.id) ?? 0,
      orders: orderMap.get(p.id)?._count._all ?? 0,
      orderValue: (orderMap.get(p.id)?._sum.total ?? ZERO).toFixed(2),
      collected: (paidMap.get(p.id) ?? ZERO).toFixed(2),
    })),
    days,
  })
})

// ---------------------------------------------------------------------------
// CSV downloads
// ---------------------------------------------------------------------------

const cell = (value: unknown) => {
  if (value === null || value === undefined) return ''
  const text = value instanceof Date ? value.toISOString() : String(value)
  // Quotes keep commas and line breaks inside one cell; a leading = + - @ would run as a formula in Excel.
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

function sendCsv(res: Response, name: string, header: string[], rows: unknown[][]) {
  const body = [header, ...rows].map((row) => row.map(cell).join(',')).join('\r\n')
  res.set('Content-Disposition', `attachment; filename="${name}.csv"`)
  // The byte-order mark makes Excel read ₹ and Hindi names correctly.
  res.type('text/csv; charset=utf-8').send('﻿' + body)
}

const india = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })
const when = (date: Date | null) => (date ? india.format(date) : '')

reportsRouter.get('/export/:kind', requireAny('reports.view'), async (req, res) => {
  const { from, to, moments } = rangeOf(req.query)
  const suffix = `${toDateString(from)}_to_${toDateString(to)}`
  const kind = z.enum(['orders', 'payments', 'visits', 'attendance']).catch('orders').parse(req.params.kind)

  if (kind === 'orders') {
    const orders = await db.order.findMany({
      where: { placedAt: moments },
      include: { mr: { select: { fullName: true } }, doctor: { select: { name: true, clinicName: true, city: true } }, items: true },
      orderBy: { placedAt: 'asc' },
    })
    return sendCsv(
      res,
      `orders_${suffix}`,
      ['Order', 'Placed', 'Status', 'MR', 'Doctor', 'Clinic', 'City', 'Products', 'Subtotal', 'GST', 'Total', 'Paid', 'Due'],
      orders.map((o) => [
        orderNo(o.number),
        when(o.placedAt),
        o.status,
        o.mr.fullName,
        o.doctor.name,
        o.doctor.clinicName,
        o.doctor.city,
        o.items.map((i) => `${i.productName} ${i.packSize} × ${i.qty}`).join('; '),
        o.subtotal.toFixed(2),
        o.gstAmount.toFixed(2),
        o.total.toFixed(2),
        o.paidAmount.toFixed(2),
        o.status === 'CANCELLED' ? '0.00' : o.total.minus(o.paidAmount).toFixed(2),
      ]),
    )
  }
  if (kind === 'payments') {
    const payments = await db.payment.findMany({
      where: { receivedOn: { gte: from, lte: to } },
      include: { recordedBy: { select: { fullName: true } }, order: { include: { doctor: { select: { name: true } }, mr: { select: { fullName: true } } } } },
      orderBy: [{ receivedOn: 'asc' }, { createdAt: 'asc' }],
    })
    return sendCsv(
      res,
      `payments_${suffix}`,
      ['Received on', 'Order', 'Doctor', 'MR', 'Amount', 'Mode', 'Reference', 'Note', 'Recorded by'],
      payments.map((p) => [
        toDateString(p.receivedOn),
        orderNo(p.order.number),
        p.order.doctor.name,
        p.order.mr.fullName,
        p.amount.toFixed(2),
        p.mode,
        p.reference,
        p.note,
        p.recordedBy.fullName,
      ]),
    )
  }
  if (kind === 'visits') {
    const visits = await db.visit.findMany({
      where: { checkinAt: moments },
      include: { mr: { select: { fullName: true } }, doctor: { select: { name: true, clinicName: true, city: true } } },
      orderBy: { checkinAt: 'asc' },
    })
    return sendCsv(
      res,
      `visits_${suffix}`,
      ['Checked in', 'MR', 'Doctor', 'Clinic', 'City', 'Outcome', 'Distance from clinic (m)', 'Notes', 'Next visit'],
      visits.map((v) => [
        when(v.checkinAt),
        v.mr.fullName,
        v.doctor.name,
        v.doctor.clinicName,
        v.doctor.city,
        v.outcome,
        v.distanceM,
        v.notes,
        v.nextVisitDate && toDateString(v.nextVisitDate),
      ]),
    )
  }
  const rows = await db.attendance.findMany({
    where: { day: { gte: from, lte: to } },
    include: { user: { select: { fullName: true } } },
    orderBy: [{ day: 'asc' }, { startAt: 'asc' }],
  })
  return sendCsv(
    res,
    `attendance_${suffix}`,
    ['Day', 'Employee', 'Started', 'Ended', 'Hours'],
    rows.map((a) => [
      toDateString(a.day),
      a.user.fullName,
      when(a.startAt),
      when(a.endAt),
      a.endAt ? ((a.endAt.getTime() - a.startAt.getTime()) / 3_600_000).toFixed(1) : '',
    ]),
  )
})
