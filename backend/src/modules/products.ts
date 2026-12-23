import { Router } from 'express'
import { z } from 'zod'
import { db, type Tx } from '../db.js'
import { audit } from '../lib/audit.js'
import { addDays, today, toDateString } from '../lib/dates.js'
import { conflict, notFound } from '../lib/errors.js'
import { moneySchema, optionalMoney, optionalText, wholeNumber } from '../lib/fields.js'
import { actorOf, requireAny } from '../middleware/auth.js'
import { Prisma, type Product } from '../generated/prisma/client.js'

export const productsRouter = Router()

const productSchema = z.object({
  name: z.string().trim().min(2, 'Enter the product name.').max(120, 'Use at most 120 characters.'),
  packSize: z.string().trim().max(40, 'Use at most 40 characters.'),
  sku: optionalText(40),
  category: optionalText(60),
  description: optionalText(500),
  mrp: optionalMoney,
  price: moneySchema,
  gstRate: moneySchema.refine((value) => Number(value) <= 100, 'Enter a rate between 0 and 100.'),
  hsn: optionalText(8).refine((value) => value === null || /^\d{4,8}$/.test(value), 'HSN has 4 to 8 digits.'),
  lowStockThreshold: wholeNumber(0, 1_000_000),
  isActive: z.boolean(),
})

export const toProduct = ({ mrp, price, gstRate, createdAt: _created, updatedAt: _updated, ...rest }: Product) => ({
  ...rest,
  mrp: mrp?.toFixed(2) ?? null,
  price: price.toFixed(2),
  gstRate: gstRate.toString(),
})

productsRouter.get(
  '/',
  requireAny('products.view', 'products.manage', 'stock.view', 'stock.manage'),
  async (req, res) => {
    const { permissions } = actorOf(req)
    const office = (['products.manage', 'stock.view', 'stock.manage'] as const).some((p) => permissions.has(p))
    const now = today()
    const products = await db.product.findMany({
      where: office ? undefined : { isActive: true },
      include: { batches: { where: { qtyAvailable: { gt: 0 } }, select: { qtyAvailable: true, expiryDate: true } } },
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }, { packSize: 'asc' }],
    })
    res.json({
      products: products.map(({ batches, ...product }) => {
        // A batch can be used up to and including its expiry date.
        const usable = batches.filter((b) => b.expiryDate >= now)
        const availableQty = usable.reduce((sum, b) => sum + b.qtyAvailable, 0)
        const nearest = usable.map((b) => b.expiryDate).sort((a, b) => a.getTime() - b.getTime())[0]
        return {
          ...toProduct(product),
          availableQty,
          isLow: availableQty <= product.lowStockThreshold,
          ...(office && {
            expiredQty: batches.reduce((sum, b) => sum + b.qtyAvailable, 0) - availableQty,
            nearestExpiry: nearest ? toDateString(nearest) : null,
            expiringSoon: !!nearest && nearest <= addDays(now, 30),
          }),
        }
      }),
    })
  },
)

async function assertUnique(tx: Tx, data: z.infer<typeof productSchema>, exceptId?: string) {
  const id = exceptId ? { not: exceptId } : undefined
  const same = await tx.product.findFirst({
    where: {
      id,
      name: { equals: data.name, mode: 'insensitive' },
      packSize: { equals: data.packSize, mode: 'insensitive' },
    },
  })
  const fields: Record<string, string> = {}
  if (same) fields.name = 'A product with this name and pack size already exists.'
  if (data.sku && (await tx.product.findFirst({ where: { id, sku: data.sku } }))) {
    fields.sku = 'This code is already used.'
  }
  if (Object.keys(fields).length) throw conflict('Please check the highlighted fields.', fields)
}

/** Two people saving the same product at the same moment: the database refuses the second. */
async function refuseDuplicates<T>(work: () => Promise<T>) {
  try {
    return await work()
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw conflict('A product with this name and pack size, or this code, already exists.')
    }
    throw error
  }
}

productsRouter.post('/', requireAny('products.manage'), async (req, res) => {
  const actor = actorOf(req)
  const data = productSchema.parse(req.body)
  const product = await refuseDuplicates(() =>
    db.$transaction(async (tx) => {
      await assertUnique(tx, data)
      const created = await tx.product.create({ data })
      await audit(tx, actor.id, 'product.created', created.id, toProduct(created))
      return created
    }),
  )
  res.status(201).json({ product: toProduct(product) })
})

productsRouter.put('/:id', requireAny('products.manage'), async (req, res) => {
  const actor = actorOf(req)
  const id = z.uuid().safeParse(req.params.id)
  if (!id.success) throw notFound('Product not found.')
  const data = productSchema.parse(req.body)
  await refuseDuplicates(() =>
    db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM products WHERE id = ${id.data}::uuid FOR UPDATE`
      const before = await tx.product.findUnique({ where: { id: id.data } })
      if (!before) throw notFound('Product not found.')
      await assertUnique(tx, data, id.data)
      const after = await tx.product.update({ where: { id: id.data }, data })
      await audit(tx, actor.id, 'product.updated', id.data, { before: toProduct(before), after: toProduct(after) })
    }),
  )
  res.json({ ok: true })
})
