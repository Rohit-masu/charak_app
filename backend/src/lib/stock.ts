import type { Tx } from '../db.js'
import type { StockMoveType } from '../generated/prisma/client.js'
import { conflict, notFound } from './errors.js'

interface Movement {
  batchId: string
  type: StockMoveType
  qty: number
  reason?: string
  requestId: string
  actorId: string
}

/** The only way to change a batch's quantity. Locks the batch and records the movement together. */
export async function moveStock(tx: Tx, { batchId, type, qty, reason, requestId, actorId }: Movement) {
  await tx.$queryRaw`SELECT id FROM product_batches WHERE id = ${batchId}::uuid FOR UPDATE`
  const batch = await tx.productBatch.findUnique({ where: { id: batchId } })
  if (!batch) throw notFound('Batch not found.')
  if (batch.qtyAvailable + qty < 0) {
    throw conflict('Please check the highlighted fields.', {
      qty: `Only ${batch.qtyAvailable} available in this batch.`,
    })
  }
  await tx.productBatch.update({ where: { id: batchId }, data: { qtyAvailable: { increment: qty } } })
  await tx.stockMovement.create({ data: { batchId, type, qty, reason, requestId, createdById: actorId } })
}
