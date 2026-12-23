import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db.js'
import { visibleDoctors, visibleVisits } from '../lib/access.js'
import { addDays, dateSchema, startOfDayInIndia, today, toDateString } from '../lib/dates.js'
import { conflict, notFound } from '../lib/errors.js'
import { optionalText } from '../lib/fields.js'
import { pageOf, pageSchema, PAGE_SIZE } from '../lib/paging.js'
import { actorOf, requireAny } from '../middleware/auth.js'
import { VisitOutcome, type Prisma } from '../generated/prisma/client.js'

export const visitsRouter = Router()

/** Further from the clinic than this is pointed out to Admin and the Team Leader. */
const FAR_M = 500

const listSchema = z.object({
  mrId: z.uuid().optional().catch(undefined),
  doctorId: z.uuid().optional().catch(undefined),
  from: dateSchema.optional().catch(undefined),
  to: dateSchema.optional().catch(undefined),
  page: pageSchema,
})

visitsRouter.get('/', requireAny('visits.own', 'visits.team', 'visits.view'), async (req, res) => {
  const actor = actorOf(req)
  const { mrId, doctorId, from, to, page } = listSchema.parse(req.query)
  const where: Prisma.VisitWhereInput = {
    AND: visibleVisits(actor),
    mrId,
    doctorId,
    checkinAt: {
      gte: from && startOfDayInIndia(from),
      lt: to && startOfDayInIndia(addDays(to, 1)),
    },
  }
  const [total, visits] = await Promise.all([
    db.visit.count({ where }),
    db.visit.findMany({
      where,
      include: {
        mr: { select: { id: true, fullName: true } },
        doctor: { select: { id: true, name: true, clinicName: true } },
      },
      orderBy: [{ checkinAt: 'desc' }, { id: 'desc' }],
      ...pageOf(page),
    }),
  ])
  // A doctor may have moved to someone else since the visit.
  const open = await db.doctor.findMany({
    where: { id: { in: visits.map((v) => v.doctorId) }, AND: visibleDoctors(actor) },
    select: { id: true },
  })
  const canOpen = new Set(open.map((d) => d.id))
  const supervises = actor.permissions.has('visits.view') || actor.permissions.has('visits.team')
  res.json({
    total,
    pageSize: PAGE_SIZE,
    visits: visits.map((v) => ({
      id: v.id,
      checkinAt: v.checkinAt,
      outcome: v.outcome,
      notes: v.notes,
      nextVisitDate: v.nextVisitDate && toDateString(v.nextVisitDate),
      location: { lat: v.lat, lng: v.lng, accuracyM: v.accuracyM },
      mr: v.mr,
      doctor: { ...v.doctor, canOpen: canOpen.has(v.doctorId) },
      ...(supervises && { isFar: v.distanceM !== null && v.distanceM > FAR_M, distanceM: v.distanceM }),
    })),
  })
})

const checkInSchema = z.object({
  doctorId: z.uuid(),
  location: z.object(
    {
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
      accuracyM: z.number().min(0).max(1_000_000).transform(Math.round),
    },
    'Your location is needed to check in.',
  ),
  outcome: z.enum(VisitOutcome, 'Choose what happened.'),
  notes: optionalText(1000),
  nextVisitDate: z
    .union([z.literal('').transform(() => null), dateSchema], { error: 'Enter a valid date.' })
    .refine((date) => date === null || date >= today(), 'The next visit cannot be in the past.'),
  requestId: z.uuid(),
})

type Point = { lat: number; lng: number }
export function distanceInMetres(a: Point, b: Point) {
  const rad = (degrees: number) => (degrees * Math.PI) / 180
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2
  return Math.round(2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(h))))
}

visitsRouter.post('/', requireAny('visits.own'), async (req, res) => {
  const actor = actorOf(req)
  const { location, doctorId, requestId, ...rest } = checkInSchema.parse(req.body)
  const alreadyDone = () => db.visit.findFirst({ where: { requestId, mrId: actor.id, doctorId } })
  if (!(await alreadyDone())) {
    try {
      await db.$transaction(async (tx) => {
        // Holds the doctor, so it cannot be moved to another MR in the middle of a check-in.
        await tx.$queryRaw`SELECT id FROM doctors WHERE id = ${doctorId}::uuid FOR SHARE`
        const doctor = await tx.doctor.findFirst({ where: { id: doctorId, assignedMrId: actor.id } })
        if (!doctor) throw notFound('Doctor not found.')
        if (doctor.status !== 'APPROVED') throw conflict('This doctor is not approved yet.')
        const { lat, lng } = doctor
        const distanceM = lat !== null && lng !== null ? distanceInMetres(location, { lat, lng }) : null
        await tx.visit.create({ data: { ...rest, ...location, distanceM, doctorId, requestId, mrId: actor.id } })
      })
    } catch (error) {
      // A repeat that waited for the first one.
      if (!(await alreadyDone())) throw error
    }
  }
  res.status(201).json({ ok: true })
})
