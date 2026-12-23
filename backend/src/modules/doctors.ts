import { Router } from 'express'
import { z } from 'zod'
import { db, type Tx } from '../db.js'
import { visibleDoctors, visiblePeople } from '../lib/access.js'
import { audit } from '../lib/audit.js'
import { badRequest, conflict, forbidden, notFound } from '../lib/errors.js'
import { optionalPhone, optionalText, parseId, phoneSchema } from '../lib/fields.js'
import { escapeLike, pageOf, pageSchema, PAGE_SIZE, searchSchema } from '../lib/paging.js'
import { attachPhotos, PHOTO_KINDS } from '../lib/photos.js'
import { actorOf, requireAny, type Actor } from '../middleware/auth.js'
import { DoctorStatus, Prisma, type Doctor, type PhotoKind } from '../generated/prisma/client.js'
import { MR_ROLE } from '../permissions.js'

export const doctorsRouter = Router()

const mayView = requireAny('doctors.own', 'doctors.team', 'doctors.manage')

const requiredText = (message: string, max: number) =>
  z.string().trim().min(2, message).max(max, `Use at most ${max} characters.`)
const coordinate = (limit: number) => z.number().min(-limit).max(limit)

const detailFields = {
  name: requiredText('Enter the doctor name.', 120),
  clinicName: requiredText('Enter the clinic name.', 160),
  speciality: optionalText(80),
  phone: phoneSchema,
  whatsapp: optionalPhone,
  email: z.union(
    [
      z.string().trim().length(0).transform(() => null),
      z.email('Enter a valid email address.').max(120, 'Use at most 120 characters.'),
    ],
    { error: 'Enter a valid email address.' },
  ),
  address: optionalText(300),
  area: optionalText(80),
  city: requiredText('Enter the city.', 80),
  pincode: z.union([z.string().trim().length(0).transform(() => null), z.string().trim().regex(/^[1-9]\d{5}$/, 'Enter a 6-digit pincode.')], {
    error: 'Enter a 6-digit pincode.',
  }),
  location: z.object({ lat: coordinate(90), lng: coordinate(180) }).nullable(),
}
const photoIds = Object.fromEntries(PHOTO_KINDS.map((k) => [k, z.uuid('Add this photo.')])) as Record<PhotoKind, z.ZodUUID>

const createSchema = z.object({
  ...detailFields,
  consent: z.literal(true, 'The doctor must agree before you save.'),
  photos: z.object(photoIds),
  requestId: z.uuid(),
})
const updateSchema = z.object({
  ...detailFields,
  photos: z.object(photoIds).partial(),
  version: z.number().int(),
})

const splitLocation = <T extends { location: { lat: number; lng: number } | null }>({ location, ...rest }: T) => ({
  ...rest,
  lat: location?.lat ?? null,
  lng: location?.lng ?? null,
})

const person = { select: { id: true, fullName: true, isActive: true } }

const toAudit = (d: Doctor) => ({
  name: d.name, clinicName: d.clinicName, speciality: d.speciality, phone: d.phone, whatsapp: d.whatsapp,
  email: d.email, address: d.address, area: d.area, city: d.city, pincode: d.pincode, lat: d.lat, lng: d.lng,
  status: d.status,
})

/** Anyone who may see an approved doctor may be its Admin or Team Leader; the MR edits only until approval. */
function canEdit(actor: Actor, doctor: Doctor, isTeam: boolean) {
  if (actor.permissions.has('doctors.manage')) return true
  if (doctor.status === 'APPROVED') return isTeam && actor.permissions.has('doctors.team')
  return doctor.assignedMrId === actor.id && actor.permissions.has('doctors.own')
}

const leads = async (tx: Tx, actor: Actor, memberId: string) =>
  (await tx.teamAssignment.count({ where: { leaderId: actor.id, memberId } })) > 0

/** Locks a doctor this user may see, and refuses if it changed since they opened it. */
async function lockDoctor(tx: Tx, actor: Actor, id: string, version: number) {
  await tx.$queryRaw`SELECT id FROM doctors WHERE id = ${id}::uuid FOR UPDATE`
  const doctor = await tx.doctor.findFirst({ where: { id, AND: visibleDoctors(actor) } })
  if (!doctor) throw notFound('Doctor not found.')
  if (doctor.version !== version) {
    throw conflict('Someone else changed this doctor. Reload the page to see the latest details.')
  }
  return doctor
}

const listSchema = z.object({
  search: searchSchema,
  status: z.enum(DoctorStatus).optional().catch(undefined),
  mrId: z.uuid().optional().catch(undefined),
  page: pageSchema,
})

doctorsRouter.get('/', mayView, async (req, res) => {
  const { search, status, mrId, page } = listSchema.parse(req.query)
  const contains = { contains: escapeLike(search), mode: 'insensitive' as const }
  const where: Prisma.DoctorWhereInput = {
    AND: [
      visibleDoctors(actorOf(req)),
      search
        ? { OR: [{ name: contains }, { clinicName: contains }, { phone: contains }, { area: contains }, { city: contains }] }
        : {},
    ],
    status,
    assignedMrId: mrId,
  }
  const [total, doctors] = await Promise.all([
    db.doctor.count({ where }),
    db.doctor.findMany({
      where,
      select: {
        id: true, name: true, clinicName: true, speciality: true, phone: true, area: true, city: true,
        status: true, assignedMr: person,
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      ...pageOf(page),
    }),
  ])
  res.json({ doctors, total, pageSize: PAGE_SIZE })
})

/** MRs for filters, and for Admin to assign. */
doctorsRouter.get('/mrs', requireAny('doctors.team', 'doctors.manage', 'visits.team', 'visits.view'), async (req, res) => {
  const mrs = await db.user.findMany({
    where: { AND: [visiblePeople(actorOf(req)), { roles: { some: { role: { key: MR_ROLE } } } }] },
    ...person,
    orderBy: [{ isActive: 'desc' }, { fullName: 'asc' }],
  })
  res.json({ mrs })
})

doctorsRouter.get('/:id', mayView, async (req, res) => {
  const actor = actorOf(req)
  const id = parseId(req.params.id, 'Doctor not found.')
  const doctor = await db.doctor.findFirst({
    where: { id, AND: visibleDoctors(actor) },
    include: {
      assignedMr: person,
      createdBy: person,
      decidedBy: person,
      photos: { select: { id: true, kind: true } },
    },
  })
  if (!doctor) throw notFound('Doctor not found.')
  const { lat, lng, requestId: _request, updatedAt: _updated, createdById: _c, decidedById: _d, ...rest } = doctor
  const manage = actor.permissions.has('doctors.manage')
  res.json({
    doctor: { ...rest, location: lat !== null && lng !== null ? { lat, lng } : null },
    can: {
      edit: canEdit(actor, doctor, await leads(db, actor, doctor.assignedMrId)),
      decide: manage && doctor.status === 'PENDING',
      reassign: manage,
      checkIn:
        doctor.status === 'APPROVED' && doctor.assignedMrId === actor.id && actor.permissions.has('visits.own'),
    },
  })
})

doctorsRouter.post('/', requireAny('doctors.own'), async (req, res) => {
  const actor = actorOf(req)
  const { consent: _consent, photos, requestId, ...rest } = createSchema.parse(req.body)
  const alreadyDone = () => db.doctor.findFirst({ where: { requestId, createdById: actor.id } })
  let doctor = await alreadyDone()
  if (!doctor) {
    try {
      doctor = await db.$transaction(async (tx) => {
        const created = await tx.doctor.create({
          data: {
            ...splitLocation(rest),
            requestId,
            consentAt: new Date(),
            createdById: actor.id,
            assignedMrId: actor.id,
          },
        })
        await attachPhotos(tx, actor.id, created.id, photos)
        await audit(tx, actor.id, 'doctor.created', created.id, toAudit(created))
        return created
      })
    } catch (error) {
      // A repeat that waited for the first one.
      doctor = await alreadyDone()
      if (!doctor) throw error
    }
  }
  res.status(201).json({ id: doctor.id })
})

doctorsRouter.put('/:id', mayView, async (req, res) => {
  const actor = actorOf(req)
  const id = parseId(req.params.id, 'Doctor not found.')
  const { photos, version, ...rest } = updateSchema.parse(req.body)
  await db.$transaction(async (tx) => {
    const before = await lockDoctor(tx, actor, id, version)
    if (!canEdit(actor, before, await leads(tx, actor, before.assignedMrId))) {
      throw forbidden('You cannot change this doctor now.')
    }
    // When the MR corrects a rejected doctor, it goes back to Admin.
    const resubmit = before.status === 'REJECTED' && before.assignedMrId === actor.id
    const after = await tx.doctor.update({
      where: { id },
      data: {
        ...splitLocation(rest),
        version: { increment: 1 },
        ...(resubmit && { status: 'PENDING', rejectionReason: null, decidedById: null, decidedAt: null }),
      },
    })
    await attachPhotos(tx, actor.id, id, photos)
    await audit(tx, actor.id, 'doctor.updated', id, {
      before: toAudit(before),
      after: toAudit(after),
      photosReplaced: Object.keys(photos),
    })
  })
  res.json({ ok: true })
})

const decideSchema = z.discriminatedUnion('decision', [
  z.object({ decision: z.literal('APPROVED'), version: z.number().int() }),
  z.object({
    decision: z.literal('REJECTED'),
    version: z.number().int(),
    reason: z.string().trim().min(3, 'Enter the reason.').max(300, 'Use at most 300 characters.'),
  }),
])

doctorsRouter.post('/:id/decision', requireAny('doctors.manage'), async (req, res) => {
  const actor = actorOf(req)
  const id = parseId(req.params.id, 'Doctor not found.')
  const input = decideSchema.parse(req.body)
  await db.$transaction(async (tx) => {
    const doctor = await lockDoctor(tx, actor, id, input.version)
    if (doctor.status !== 'PENDING') throw conflict('This doctor is not waiting for approval.')
    const reason = input.decision === 'REJECTED' ? input.reason : null
    await tx.doctor.update({
      where: { id },
      data: {
        status: input.decision,
        rejectionReason: reason,
        decidedById: actor.id,
        decidedAt: new Date(),
        version: { increment: 1 },
      },
    })
    await audit(tx, actor.id, input.decision === 'APPROVED' ? 'doctor.approved' : 'doctor.rejected', id, { reason })
  })
  res.json({ ok: true })
})

doctorsRouter.put('/:id/mr', requireAny('doctors.manage'), async (req, res) => {
  const actor = actorOf(req)
  const id = parseId(req.params.id, 'Doctor not found.')
  const { mrId, version } = z.object({ mrId: z.uuid('Choose an MR.'), version: z.number().int() }).parse(req.body)
  await db.$transaction(async (tx) => {
    const doctor = await lockDoctor(tx, actor, id, version)
    const mr = await tx.user.findFirst({
      where: { id: mrId, isActive: true, roles: { some: { role: { key: MR_ROLE } } } },
    })
    if (!mr) throw badRequest('Please check the highlighted fields.', { mrId: 'Choose an active MR.' })
    if (doctor.assignedMrId === mrId) return
    await tx.doctor.update({ where: { id }, data: { assignedMrId: mrId, version: { increment: 1 } } })
    await audit(tx, actor.id, 'doctor.reassigned', id, { from: doctor.assignedMrId, to: mrId })
  })
  res.json({ ok: true })
})
