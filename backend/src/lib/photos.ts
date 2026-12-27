import { readFile, rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import { config } from '../config.js'
import { db, type Tx } from '../db.js'
import { PhotoKind } from '../generated/prisma/client.js'
import { badRequest } from './errors.js'

const folder = resolve(config.UPLOAD_DIR)
const UNUSED_AFTER_MS = 24 * 60 * 60 * 1000

export const PHOTO_KINDS = Object.values(PhotoKind)

/** The name comes only from our own id, never from the user. */
export const photoPath = (id: string) => resolve(folder, `${id}.jpg`)

/** Photos live in the database, so free hosts without a lasting disk keep them. Old uploads may still be files. */
export const readPhoto = async (photo: { id: string; data: Uint8Array | null }) =>
  photo.data ? Buffer.from(photo.data) : await readFile(photoPath(photo.id)).catch(() => null)

export const deletePhotoFile = (id: string) => rm(photoPath(id), { force: true })

/** Gives a doctor the photos this user uploaded, replacing earlier ones of the same kind. */
export async function attachPhotos(
  tx: Tx,
  actorId: string,
  doctorId: string,
  photos: Partial<Record<PhotoKind, string>>,
) {
  const current = new Map((await tx.photo.findMany({ where: { doctorId }, select: { id: true, kind: true } })).map((p) => [p.kind, p.id]))
  for (const kind of PHOTO_KINDS) {
    const id = photos[kind]
    if (!id || current.get(kind) === id) continue
    await tx.photo.updateMany({ where: { doctorId, kind }, data: { doctorId: null, kind: null } })
    const { count } = await tx.photo.updateMany({
      where: { id, uploadedById: actorId, doctorId: null },
      data: { doctorId, kind },
    })
    if (count !== 1) {
      throw badRequest('Please check the highlighted fields.', {
        [`photos.${kind}`]: 'This photo is no longer available. Please add it again.',
      })
    }
  }
  if ((await tx.photo.count({ where: { doctorId } })) !== PHOTO_KINDS.length) {
    throw badRequest('All 4 photos are required.')
  }
}

/** Removes uploads that were never used, and photos that were replaced. */
export async function removeUnusedPhotos(now = Date.now()) {
  const unused = await db.photo.findMany({
    where: { doctorId: null, createdAt: { lt: new Date(now - UNUSED_AFTER_MS) } },
    select: { id: true },
  })
  for (const { id } of unused) {
    // Someone may have used it since; only a photo that is still unused is removed.
    const { count } = await db.photo.deleteMany({ where: { id, doctorId: null } })
    if (count) await deletePhotoFile(id)
  }
}
