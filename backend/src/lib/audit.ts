import type { Tx } from '../db.js'
import type { Prisma } from '../generated/prisma/client.js'

/** Write inside the same transaction as the change. Never include passwords. */
export const audit = (tx: Tx, actorId: string, action: string, entityId: string, details?: Prisma.InputJsonValue) =>
  tx.auditLog.create({ data: { actorId, action, entityId, details } })
