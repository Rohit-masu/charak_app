import { randomUUID } from 'node:crypto'
import express, { Router } from 'express'
import { db } from '../db.js'
import { visibleDoctors } from '../lib/access.js'
import { ApiError, badRequest, notFound } from '../lib/errors.js'
import { parseId } from '../lib/fields.js'
import { readPhoto } from '../lib/photos.js'
import { actorOf, requireAny } from '../middleware/auth.js'

export const photosRouter = Router()

const MAX_BYTES = 1024 * 1024
/** Enough for several doctors in progress; stops one account from filling the disk. */
const MAX_UNUSED = 40

const mayUsePhotos = requireAny('doctors.own', 'doctors.team', 'doctors.manage')

// The browser makes every photo a small JPEG before sending it, which also removes hidden camera data.
photosRouter.post(
  '/',
  mayUsePhotos,
  express.raw({ type: 'image/jpeg', limit: MAX_BYTES }),
  async (req, res) => {
    const actor = actorOf(req)
    const data: unknown = req.body
    const isJpeg = Buffer.isBuffer(data) && data.length > 100 && data.readUIntBE(0, 3) === 0xffd8ff
    if (!isJpeg) throw badRequest('Please choose a photo.')
    if ((await db.photo.count({ where: { uploadedById: actor.id, doctorId: null } })) >= MAX_UNUSED) {
      throw new ApiError(429, 'TOO_MANY_PHOTOS', 'Too many unused photos. Please try again tomorrow.')
    }
    const id = randomUUID()
    await db.photo.create({ data: { id, data: new Uint8Array(data), uploadedById: actor.id } })
    res.status(201).json({ id })
  },
)

photosRouter.get('/:id', mayUsePhotos, async (req, res) => {
  const actor = actorOf(req)
  const id = parseId(req.params.id, 'Photo not found.')
  const photo = await db.photo.findUnique({ where: { id } })
  // An upload not used yet belongs to its uploader; otherwise whoever may see the doctor may see the photo.
  const allowed = photo?.doctorId
    ? await db.doctor.findFirst({ where: { id: photo.doctorId, AND: visibleDoctors(actor) }, select: { id: true } })
    : photo?.uploadedById === actor.id
  const bytes = allowed && photo ? await readPhoto(photo) : null
  if (!bytes) throw notFound('Photo not found.')
  res.type('image/jpeg').send(bytes)
})
