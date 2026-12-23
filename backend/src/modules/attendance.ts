import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db.js'
import { visibleAttendance, visiblePeople } from '../lib/access.js'
import { audit } from '../lib/audit.js'
import { addDays, dateSchema, today, toDateString } from '../lib/dates.js'
import { conflict } from '../lib/errors.js'
import { pageOf, pageSchema, PAGE_SIZE } from '../lib/paging.js'
import { actorOf, requireAny } from '../middleware/auth.js'
import { ADMIN_ROLE } from '../permissions.js'
import { Prisma, type Attendance } from '../generated/prisma/client.js'

export const attendanceRouter = Router()

export const locationSchema = z.object(
  {
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    accuracyM: z.number().min(0).max(1_000_000).transform(Math.round),
  },
  'Your location is needed.',
)

const toDay = (a: Attendance) => ({
  id: a.id,
  day: toDateString(a.day),
  startAt: a.startAt,
  start: { lat: a.startLat, lng: a.startLng, accuracyM: a.startAccuracyM },
  endAt: a.endAt,
  end: a.endLat !== null && a.endLng !== null ? { lat: a.endLat, lng: a.endLng, accuracyM: a.endAccuracyM } : null,
  /** Whole minutes between start and end, once the day has ended. */
  minutes: a.endAt ? Math.round((a.endAt.getTime() - a.startAt.getTime()) / 60_000) : null,
})

attendanceRouter.get('/today', requireAny('attendance.own'), async (req, res) => {
  const actor = actorOf(req)
  const record = await db.attendance.findUnique({ where: { userId_day: { userId: actor.id, day: today() } } })
  res.json({ day: toDateString(today()), attendance: record && toDay(record) })
})

attendanceRouter.post('/start', requireAny('attendance.own'), async (req, res) => {
  const actor = actorOf(req)
  const { location } = z.object({ location: locationSchema }).parse(req.body)
  try {
    await db.$transaction(async (tx) => {
      const record = await tx.attendance.create({
        data: {
          userId: actor.id,
          day: today(),
          startLat: location.lat,
          startLng: location.lng,
          startAccuracyM: location.accuracyM,
        },
      })
      await audit(tx, actor.id, 'attendance.started', record.id)
    })
  } catch (error) {
    // Starting twice (a double tap, or a second phone) keeps the first start.
    if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')) throw error
  }
  res.status(201).json({ ok: true })
})

attendanceRouter.post('/end', requireAny('attendance.own'), async (req, res) => {
  const actor = actorOf(req)
  const { location } = z.object({ location: locationSchema }).parse(req.body)
  const record = await db.attendance.findUnique({ where: { userId_day: { userId: actor.id, day: today() } } })
  if (!record) throw conflict('Start your day first.')
  if (!record.endAt) {
    // Only a day that has not ended yet is changed, so a repeat keeps the first end time.
    const { count } = await db.attendance.updateMany({
      where: { id: record.id, endAt: null },
      data: { endAt: new Date(), endLat: location.lat, endLng: location.lng, endAccuracyM: location.accuracyM },
    })
    if (count) await db.auditLog.create({ data: { actorId: actor.id, action: 'attendance.ended', entityId: record.id } })
  }
  res.json({ ok: true })
})

const listSchema = z.object({
  userId: z.uuid().optional().catch(undefined),
  from: dateSchema.optional().catch(undefined),
  to: dateSchema.optional().catch(undefined),
  page: pageSchema,
})

attendanceRouter.get('/', requireAny('attendance.own', 'attendance.team', 'attendance.view'), async (req, res) => {
  const actor = actorOf(req)
  const { userId, from, to, page } = listSchema.parse(req.query)
  const where: Prisma.AttendanceWhereInput = { AND: visibleAttendance(actor), userId, day: { gte: from, lte: to } }
  const [total, rows] = await Promise.all([
    db.attendance.count({ where }),
    db.attendance.findMany({
      where,
      include: { user: { select: { id: true, fullName: true } } },
      orderBy: [{ day: 'desc' }, { startAt: 'asc' }],
      ...pageOf(page),
    }),
  ])
  res.json({ total, pageSize: PAGE_SIZE, attendance: rows.map((a) => ({ ...toDay(a), user: a.user })) })
})

/** One day for supervisors: who started, who ended, and who has not started. */
attendanceRouter.get('/day', requireAny('attendance.team', 'attendance.view'), async (req, res) => {
  const actor = actorOf(req)
  const day = dateSchema.catch(today()).parse(req.query.day ?? '')
  const rows = await db.attendance.findMany({
    where: { AND: visibleAttendance(actor), day },
    include: { user: { select: { id: true, fullName: true } } },
    orderBy: { startAt: 'asc' },
  })
  // Active employees whose role uses attendance, within what this user may see. Admins are not field staff.
  const people = await db.user.findMany({
    where: {
      AND: [visiblePeople(actor), { NOT: { id: actor.id } }],
      isActive: true,
      roles: {
        some: { role: { key: { not: ADMIN_ROLE }, permissions: { some: { permission: 'attendance.own' } } } },
        none: { role: { key: ADMIN_ROLE } },
      },
    },
    select: { id: true, fullName: true },
    orderBy: { fullName: 'asc' },
  })
  const started = new Set(rows.map((r) => r.userId))
  res.json({
    day: toDateString(day),
    isToday: day.getTime() === today().getTime(),
    attendance: rows.map((a) => ({ ...toDay(a), user: a.user })),
    notStarted: people.filter((p) => !started.has(p.id)),
  })
})

export const lastWeek = () => ({ from: addDays(today(), -6), to: today() })
