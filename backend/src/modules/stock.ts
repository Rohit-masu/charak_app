import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db.js'
import { audit } from '../lib/audit.js'
import { addDays, dateSchema, daysBetween, today, toDateString } from '../lib/dates.js'
import { badRequest, conflict, notFound } from '../lib/errors.js'
import { optionalMoney, parseId, wholeNumber } from '../lib/fields.js'
import { moveStock } from '../lib/stock.js'
import { actorOf, requireAny } from '../middleware/auth.js'
import { Prisma, type ProductBatch } from '../generated/prisma/client.js'
import { toProduct } from './products.js'

export const stockRouter = Router()

const EXPIRY_WINDOW_DAYS = 60
const HISTORY_PAGE = 50

const isDuplicate = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'

const toBatch = (batch: ProductBatch, showCost: boolean) => ({
  id: batch.id,
  batchNo: batch.batchNo,
  mfgDate: batch.mfgDate ? toDateString(batch.mfgDate) : null,
  expiryDate: toDateString(batch.expiryDate),
  daysLeft: daysBetween(today(), batch.expiryDate),
  qtyAvailable: batch.qtyAvailable,
  ...(showCost && { purchaseCost: batch.purchaseCost?.toFixed(2) ?? null }),
})

const batchFields = {
  batchNo: z.string().trim().toUpperCase().min(1, 'Enter the batch number.').max(40, 'Use at most 40 characters.'),
  mfgDate: z.union([z.literal('').transform(() => null), dateSchema], { error: 'Enter a valid date.' }),
  expiryDate: dateSchema,
  purchaseCost: optionalMoney,
}

function checkDates({ mfgDate, expiryDate }: { mfgDate: Date | null; expiryDate: Date }) {
  if (mfgDate && mfgDate >= expiryDate) {
    throw badRequest('Please check the highlighted fields.', { expiryDate: 'Expiry must be after manufacture.' })
  }
}

const duplicateBatch = () =>
  conflict('Please check the highlighted fields.', { batchNo: 'This batch already exists for this product.' })

stockRouter.get('/expiry', requireAny('stock.view', 'stock.manage'), async (_req, res) => {
  const batches = await db.productBatch.findMany({
    where: { qtyAvailable: { gt: 0 }, expiryDate: { lte: addDays(today(), EXPIRY_WINDOW_DAYS) } },
    include: { product: { select: { id: true, name: true, packSize: true } } },
    orderBy: [{ expiryDate: 'asc' }, { batchNo: 'asc' }],
  })
  res.json({ batches: batches.map(({ product, ...batch }) => ({ ...toBatch(batch, false), product })) })
})

stockRouter.get('/products/:id', requireAny('stock.view', 'stock.manage'), async (req, res) => {
  const id = parseId(req.params.id, 'Product not found.')
  const showCost = actorOf(req).permissions.has('stock.manage')
  const product = await db.product.findUnique({
    where: { id },
    include: { batches: { orderBy: [{ expiryDate: 'asc' }, { batchNo: 'asc' }] } },
  })
  if (!product) throw notFound('Product not found.')
  const { batches, ...rest } = product
  res.json({ product: toProduct(rest), batches: batches.map((batch) => toBatch(batch, showCost)) })
})

stockRouter.get('/products/:id/movements', requireAny('stock.view', 'stock.manage'), async (req, res) => {
  const productId = parseId(req.params.id, 'Product not found.')
  const before = z
    .string()
    .regex(/^\d{1,18}$/)
    .optional()
    .parse(req.query.before)
  const rows = await db.stockMovement.findMany({
    where: { batch: { productId }, id: before ? { lt: BigInt(before) } : undefined },
    include: { batch: { select: { batchNo: true } }, createdBy: { select: { fullName: true } } },
    orderBy: { id: 'desc' },
    take: HISTORY_PAGE + 1,
  })
  const page = rows.slice(0, HISTORY_PAGE)
  res.json({
    movements: page.map((m) => ({
      id: m.id.toString(),
      type: m.type,
      qty: m.qty,
      reason: m.reason,
      batchNo: m.batch.batchNo,
      by: m.createdBy.fullName,
      at: m.createdAt,
    })),
    next: rows.length > HISTORY_PAGE ? page.at(-1)!.id.toString() : null,
  })
})

const receiveSchema = z.object({
  ...batchFields,
  productId: z.uuid(),
  qty: wholeNumber(1, 1_000_000),
  requestId: z.uuid(),
})

stockRouter.post('/batches', requireAny('stock.manage'), async (req, res) => {
  const actor = actorOf(req)
  const { qty, requestId, ...data } = receiveSchema.parse(req.body)
  checkDates(data)
  const { productId, batchNo } = data
  const alreadyDone = () =>
    db.stockMovement.findFirst({
      where: { requestId, type: 'RECEIPT', qty, createdById: actor.id, batch: { productId, batchNo } },
    })

  if (!(await alreadyDone())) {
    try {
      await db.$transaction(async (tx) => {
        if (!(await tx.product.findUnique({ where: { id: productId } }))) throw notFound('Product not found.')
        const batch = await tx.productBatch.create({ data: { ...data, qtyAvailable: 0 } })
        await moveStock(tx, { batchId: batch.id, type: 'RECEIPT', qty, requestId, actorId: actor.id })
        const { qtyAvailable: _none, ...details } = toBatch(batch, true)
        await audit(tx, actor.id, 'stock.received', batch.id, { ...details, qty })
      })
    } catch (error) {
      if (!isDuplicate(error)) throw error
      // Either a repeat of this same request, or a batch that really exists already.
      if (!(await alreadyDone())) throw duplicateBatch()
    }
  }
  res.status(201).json({ ok: true })
})

/** Corrects the details of a batch. Quantity changes only through receipts and adjustments. */
stockRouter.put('/batches/:id', requireAny('stock.manage'), async (req, res) => {
  const actor = actorOf(req)
  const id = parseId(req.params.id, 'Batch not found.')
  const data = z.object(batchFields).parse(req.body)
  checkDates(data)
  try {
    await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM product_batches WHERE id = ${id}::uuid FOR UPDATE`
      const before = await tx.productBatch.findUnique({ where: { id } })
      if (!before) throw notFound('Batch not found.')
      const after = await tx.productBatch.update({ where: { id }, data })
      await audit(tx, actor.id, 'batch.updated', id, { before: toBatch(before, true), after: toBatch(after, true) })
    })
  } catch (error) {
    if (isDuplicate(error)) throw duplicateBatch()
    throw error
  }
  res.json({ ok: true })
})

const adjustSchema = z.object({
  qty: wholeNumber(-1_000_000, 1_000_000).refine((value) => value !== 0, 'Enter a quantity.'),
  reason: z.string().trim().min(3, 'Enter the reason.').max(200, 'Use at most 200 characters.'),
  requestId: z.uuid(),
})

stockRouter.post('/batches/:id/adjust', requireAny('stock.manage'), async (req, res) => {
  const actor = actorOf(req)
  const batchId = parseId(req.params.id, 'Batch not found.')
  const { qty, reason, requestId } = adjustSchema.parse(req.body)
  const alreadyDone = () =>
    db.stockMovement.findFirst({ where: { requestId, batchId, type: 'ADJUSTMENT', qty, createdById: actor.id } })

  if (!(await alreadyDone())) {
    try {
      await db.$transaction((tx) =>
        moveStock(tx, { batchId, type: 'ADJUSTMENT', qty, reason, requestId, actorId: actor.id }),
      )
    } catch (error) {
      // A repeat that waited for the first one may be refused for the quantity the first one took.
      if (!(await alreadyDone())) {
        if (isDuplicate(error)) throw conflict('This request was already used for another change. Please try again.')
        throw error
      }
    }
  }
  res.json({ ok: true })
})
