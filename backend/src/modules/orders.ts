import { randomUUID } from 'node:crypto'
import { Router } from 'express'
import { z } from 'zod'
import { db, type Tx } from '../db.js'
import { seesOrderAmounts, visibleDoctors, visibleOrders } from '../lib/access.js'
import { audit } from '../lib/audit.js'
import { addDays, dateSchema, startOfDayInIndia, today, toDateString } from '../lib/dates.js'
import { badRequest, conflict, notFound } from '../lib/errors.js'
import { optionalText, parseId, wholeNumber } from '../lib/fields.js'
import { pageOf, pageSchema, PAGE_SIZE } from '../lib/paging.js'
import { moveStock } from '../lib/stock.js'
import { actorOf, requireAny, type Actor } from '../middleware/auth.js'
import { OrderStatus, PaymentMode, Prisma } from '../generated/prisma/client.js'

export const ordersRouter = Router()
export const paymentsRouter = Router()

const D = Prisma.Decimal
const ZERO = new D(0)
const MAX_LINES = 50

export const orderNo = (n: number) => `ORD-${String(n).padStart(6, '0')}`
const PAYMENT_STATES = ['UNPAID', 'PARTIAL', 'PAID'] as const
export const paymentState = (paid: Prisma.Decimal, total: Prisma.Decimal) =>
  paid.isZero() ? 'UNPAID' : paid.gte(total) ? 'PAID' : 'PARTIAL'

const mayView = requireAny('orders.own', 'orders.team', 'orders.manage', 'payments.manage', 'reports.view')

// ---------------------------------------------------------------------------
// Listing
// ---------------------------------------------------------------------------

const listSchema = z.object({
  status: z.enum(OrderStatus).optional().catch(undefined),
  payment: z.enum(PAYMENT_STATES).optional().catch(undefined),
  mrId: z.uuid().optional().catch(undefined),
  doctorId: z.uuid().optional().catch(undefined),
  from: dateSchema.optional().catch(undefined),
  to: dateSchema.optional().catch(undefined),
  page: pageSchema,
})

const paymentWhere = (state: (typeof PAYMENT_STATES)[number] | undefined): Prisma.OrderWhereInput => {
  if (state === 'UNPAID') return { paidAmount: 0, status: { not: 'CANCELLED' } }
  if (state === 'PAID') return { paidAmount: { equals: db.order.fields.total } }
  if (state === 'PARTIAL') return { paidAmount: { gt: 0, lt: db.order.fields.total } }
  return {}
}

ordersRouter.get('/', mayView, async (req, res) => {
  const actor = actorOf(req)
  const { status, payment, mrId, doctorId, from, to, page } = listSchema.parse(req.query)
  const where: Prisma.OrderWhereInput = {
    AND: [visibleOrders(actor), paymentWhere(payment)],
    status,
    mrId,
    doctorId,
    placedAt: { gte: from && startOfDayInIndia(from), lt: to && startOfDayInIndia(addDays(to, 1)) },
  }
  const [total, orders] = await Promise.all([
    db.order.count({ where }),
    db.order.findMany({
      where,
      include: {
        mr: { select: { id: true, fullName: true } },
        doctor: { select: { id: true, name: true, clinicName: true, city: true } },
        _count: { select: { items: true } },
        items: { select: { qty: true } },
      },
      orderBy: [{ placedAt: 'desc' }, { id: 'desc' }],
      ...pageOf(page),
    }),
  ])
  res.json({
    total,
    pageSize: PAGE_SIZE,
    orders: orders.map((o) => ({
      id: o.id,
      number: orderNo(o.number),
      status: o.status,
      placedAt: o.placedAt,
      mr: o.mr,
      doctor: o.doctor,
      lines: o._count.items,
      units: o.items.reduce((sum, i) => sum + i.qty, 0),
      ...(seesOrderAmounts(actor, o) && {
        total: o.total.toFixed(2),
        paidAmount: o.paidAmount.toFixed(2),
        dueAmount: o.status === 'CANCELLED' ? '0.00' : o.total.minus(o.paidAmount).toFixed(2),
        payment: paymentState(o.paidAmount, o.total),
      }),
    })),
  })
})

// ---------------------------------------------------------------------------
// Detail
// ---------------------------------------------------------------------------

async function findVisibleOrder(actor: Actor, id: string) {
  const order = await db.order.findFirst({
    where: { id, AND: visibleOrders(actor) },
    include: {
      mr: { select: { id: true, fullName: true, phone: true } },
      doctor: { select: { id: true, name: true, clinicName: true, city: true, phone: true, address: true } },
      items: {
        orderBy: { productName: 'asc' },
        include: { allocations: { include: { batch: { select: { batchNo: true, expiryDate: true } } } } },
      },
      payments: { orderBy: [{ receivedOn: 'asc' }, { createdAt: 'asc' }], include: { recordedBy: { select: { fullName: true } } } },
      invoice: { select: { number: true, invoiceDate: true } },
    },
  })
  if (!order) throw notFound('Order not found.')
  return order
}

/** What this user may do next with the order. The server checks again when they do it. */
export function actionsFor(
  actor: Actor,
  order: { status: OrderStatus; mrId: string; paidAmount: Prisma.Decimal; total: Prisma.Decimal; invoice?: { number: string } | null },
) {
  const manage = actor.permissions.has('orders.manage')
  const own = actor.permissions.has('orders.own') && order.mrId === actor.id
  const unpaid = order.paidAmount.isZero()
  const invoiced = !!order.invoice
  return {
    confirm: manage && order.status === 'PLACED',
    dispatch: manage && order.status === 'CONFIRMED',
    // The MR hands the packs to the doctor, so they may mark their own order delivered (client, Dec 2026).
    deliver: (manage || own) && order.status === 'DISPATCHED',
    // Before confirmation the MR or the office may change it; once confirmed only the office; never after dispatch or an invoice.
    edit: !invoiced && ((order.status === 'PLACED' && (manage || own)) || (order.status === 'CONFIRMED' && manage)),
    invoice: manage && !invoiced && ['DISPATCHED', 'DELIVERED'].includes(order.status),
    cancel: unpaid && ((manage && ['PLACED', 'CONFIRMED'].includes(order.status)) || (own && order.status === 'PLACED')),
    pay: actor.permissions.has('payments.manage') && order.status !== 'CANCELLED' && order.paidAmount.lt(order.total),
    correct: manage && actor.permissions.has('payments.manage') && order.paidAmount.gt(0),
  }
}

ordersRouter.get('/:id', mayView, async (req, res) => {
  const actor = actorOf(req)
  const order = await findVisibleOrder(actor, parseId(req.params.id, 'Order not found.'))
  const amounts = seesOrderAmounts(actor, order)
  const doctorOpen = await db.doctor.findFirst({ where: { id: order.doctorId, AND: visibleDoctors(actor) }, select: { id: true } })
  res.json({
    order: {
      id: order.id,
      number: orderNo(order.number),
      status: order.status,
      notes: order.notes,
      version: order.version,
      placedAt: order.placedAt,
      confirmedAt: order.confirmedAt,
      dispatchedAt: order.dispatchedAt,
      deliveredAt: order.deliveredAt,
      cancelledAt: order.cancelledAt,
      cancelReason: order.cancelReason,
      mr: order.mr,
      doctor: { ...order.doctor, canOpen: !!doctorOpen },
      items: order.items.map((i) => ({
        id: i.id,
        productId: i.productId,
        productName: i.productName,
        packSize: i.packSize,
        qty: i.qty,
        batches: i.allocations.map((a) => ({ batchNo: a.batch.batchNo, expiryDate: toDateString(a.batch.expiryDate), qty: a.qty })),
        ...(amounts && {
          unitPrice: i.unitPrice.toFixed(2),
          gstRate: i.gstRate.toString(),
          lineTotal: i.lineTotal.toFixed(2),
          gstAmount: i.gstAmount.toFixed(2),
        }),
      })),
      ...(amounts && {
        subtotal: order.subtotal.toFixed(2),
        gstAmount: order.gstAmount.toFixed(2),
        total: order.total.toFixed(2),
        paidAmount: order.paidAmount.toFixed(2),
        dueAmount: order.status === 'CANCELLED' ? '0.00' : order.total.minus(order.paidAmount).toFixed(2),
        payment: paymentState(order.paidAmount, order.total),
        payments: order.payments.map((p) => ({
          id: p.id,
          amount: p.amount.toFixed(2),
          mode: p.mode,
          receivedOn: toDateString(p.receivedOn),
          reference: p.reference,
          note: p.note,
          by: p.recordedBy.fullName,
          at: p.createdAt,
        })),
      }),
      invoice: amounts && order.invoice ? { number: order.invoice.number, date: toDateString(order.invoice.invoiceDate) } : null,
      actions: actionsFor(actor, order),
    },
  })
})

// ---------------------------------------------------------------------------
// Placing an order
// ---------------------------------------------------------------------------

const placeSchema = z.object({
  doctorId: z.uuid('Choose a doctor.'),
  items: z
    .array(z.object({ productId: z.uuid(), qty: wholeNumber(1, 100_000) }))
    .min(1, 'Add at least one product.')
    .max(MAX_LINES, `Use at most ${MAX_LINES} products in one order.`),
  notes: optionalText(500),
  requestId: z.uuid(),
})

/** Money for one line, rounded to paise the way a bill shows it. */
export function lineMoney(unitPrice: Prisma.Decimal, gstRate: Prisma.Decimal, qty: number) {
  const lineTotal = unitPrice.times(qty).toDecimalPlaces(2, D.ROUND_HALF_UP)
  const gstAmount = lineTotal.times(gstRate).dividedBy(100).toDecimalPlaces(2, D.ROUND_HALF_UP)
  return { lineTotal, gstAmount }
}

/** Prices every line from the products (never from the browser) and adds up the order. */
async function priceLines(tx: Tx, qtyByProduct: Map<string, number>) {
  const products = await tx.product.findMany({ where: { id: { in: [...qtyByProduct.keys()] } } })
  const byId = new Map(products.map((p) => [p.id, p]))
  let subtotal = ZERO
  let gstAmount = ZERO
  const lines: Prisma.OrderItemCreateWithoutOrderInput[] = []
  for (const [productId, qty] of qtyByProduct) {
    const product = byId.get(productId)
    if (!product || !product.isActive) throw conflict('A product in this order is no longer available. Please remove it.')
    const money = lineMoney(product.price, product.gstRate, qty)
    subtotal = subtotal.plus(money.lineTotal)
    gstAmount = gstAmount.plus(money.gstAmount)
    lines.push({
      product: { connect: { id: productId } },
      productName: product.name,
      packSize: product.packSize,
      hsn: product.hsn,
      qty,
      unitPrice: product.price,
      gstRate: product.gstRate,
      ...money,
    })
  }
  return { lines, subtotal, gstAmount, total: subtotal.plus(gstAmount) }
}

/** The same product twice is one line. */
function qtyMap(items: { productId: string; qty: number }[]) {
  const qtyByProduct = new Map<string, number>()
  for (const { productId, qty } of items) qtyByProduct.set(productId, (qtyByProduct.get(productId) ?? 0) + qty)
  return qtyByProduct
}

ordersRouter.post('/', requireAny('orders.own'), async (req, res) => {
  const actor = actorOf(req)
  const { doctorId, items, notes, requestId } = placeSchema.parse(req.body)
  const qtyByProduct = qtyMap(items)

  const alreadyDone = () => db.order.findFirst({ where: { requestId, mrId: actor.id }, select: { id: true } })
  let done = await alreadyDone()
  if (!done) {
    try {
      done = await db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM doctors WHERE id = ${doctorId}::uuid FOR SHARE`
        const doctor = await tx.doctor.findFirst({ where: { id: doctorId, assignedMrId: actor.id } })
        if (!doctor) throw notFound('Doctor not found.')
        if (doctor.status !== 'APPROVED') throw conflict('Orders can be placed only for approved doctors.')

        const { lines, subtotal, gstAmount, total } = await priceLines(tx, qtyByProduct)
        const order = await tx.order.create({
          data: { doctorId, mrId: actor.id, notes, subtotal, gstAmount, total, requestId, items: { create: lines } },
        })
        await audit(tx, actor.id, 'order.placed', order.id, {
          number: orderNo(order.number),
          doctorId,
          total: order.total.toFixed(2),
          items: [...qtyByProduct].map(([productId, qty]) => ({ productId, qty })),
        })
        return { id: order.id }
      })
    } catch (error) {
      // A repeat that waited for the first one.
      done = await alreadyDone()
      if (!done) throw error
    }
  }
  res.status(201).json({ id: done.id })
})

// ---------------------------------------------------------------------------
// Status changes
// ---------------------------------------------------------------------------

const versionSchema = z.object({ version: wholeNumber(1, 1_000_000_000) })

/** Locks the order, and refuses if someone changed it after this user opened it. */
async function lockOrder(tx: Tx, id: string, version: number) {
  await tx.$queryRaw`SELECT id FROM orders WHERE id = ${id}::uuid FOR UPDATE`
  const order = await tx.order.findUnique({ where: { id }, include: { items: true } })
  if (!order) throw notFound('Order not found.')
  if (order.version !== version) throw conflict('This order was changed by someone else. Please reload it and try again.')
  return order
}

function change(
  action: 'confirm' | 'dispatch' | 'deliver',
  from: OrderStatus,
  to: OrderStatus,
  stamp: 'confirmedAt' | 'dispatchedAt' | 'deliveredAt',
  work?: (tx: Tx, order: Awaited<ReturnType<typeof lockOrder>>, actor: Actor) => Promise<void>,
  ownToo = false,
) {
  const who = ownToo ? requireAny('orders.manage', 'orders.own') : requireAny('orders.manage')
  ordersRouter.post(`/:id/${action}`, who, async (req, res) => {
    const actor = actorOf(req)
    const id = parseId(req.params.id, 'Order not found.')
    const { version } = versionSchema.parse(req.body)
    await db.$transaction(async (tx) => {
      const order = await lockOrder(tx, id, version)
      if (!actor.permissions.has('orders.manage') && order.mrId !== actor.id) throw notFound('Order not found.')
      if (order.status !== from) throw conflict(`Only ${from.toLowerCase()} orders can be marked ${to.toLowerCase()}.`)
      await work?.(tx, order, actor)
      await tx.order.update({ where: { id }, data: { status: to, [stamp]: new Date(), version: { increment: 1 } } })
      await audit(tx, actor.id, `order.${to.toLowerCase()}`, id, { number: orderNo(order.number) })
    })
    res.json({ ok: true })
  })
}

/** Usable stock per product: batches not expired (a batch is usable on its expiry date). */
async function usableStock(tx: Tx, productIds: string[]) {
  const batches = await tx.productBatch.findMany({
    where: { productId: { in: productIds }, qtyAvailable: { gt: 0 }, expiryDate: { gte: today() } },
    orderBy: [{ expiryDate: 'asc' }, { createdAt: 'asc' }],
  })
  return batches
}

function shortages(order: { items: { productId: string; productName: string; packSize: string; qty: number }[] }, batches: { productId: string; qtyAvailable: number }[]) {
  const have = new Map<string, number>()
  for (const b of batches) have.set(b.productId, (have.get(b.productId) ?? 0) + b.qtyAvailable)
  return order.items
    .filter((i) => (have.get(i.productId) ?? 0) < i.qty)
    .map((i) => `${i.productName} ${i.packSize}`.trim() + `: ${have.get(i.productId) ?? 0} available, ${i.qty} needed`)
}

change('confirm', 'PLACED', 'CONFIRMED', 'confirmedAt', async (tx, order) => {
  const short = shortages(order, await usableStock(tx, order.items.map((i) => i.productId)))
  if (short.length) throw conflict(`Not enough stock. ${short.join('; ')}.`)
})

// Stock leaves at dispatch, from the batches that expire first.
change('dispatch', 'CONFIRMED', 'DISPATCHED', 'dispatchedAt', async (tx, order, actor) => {
  const productIds = order.items.map((i) => i.productId)
  // Lock the batches in a fixed order, so two dispatches never wait for each other.
  await tx.$queryRaw`SELECT id FROM product_batches WHERE product_id = ANY(${productIds}::uuid[]) ORDER BY id FOR UPDATE`
  const batches = await usableStock(tx, productIds)
  const short = shortages(order, batches)
  if (short.length) throw conflict(`Not enough stock to dispatch. ${short.join('; ')}.`)
  for (const item of order.items) {
    let left = item.qty
    for (const batch of batches.filter((b) => b.productId === item.productId)) {
      if (left === 0) break
      const take = Math.min(left, batch.qtyAvailable)
      if (take === 0) continue
      await moveStock(tx, {
        batchId: batch.id,
        type: 'SALE',
        qty: -take,
        reason: `Order ${orderNo(order.number)}`,
        requestId: randomUUID(),
        actorId: actor.id,
      })
      await tx.orderAllocation.create({ data: { orderItemId: item.id, batchId: batch.id, qty: take } })
      batch.qtyAvailable -= take
      left -= take
    }
  }
})

change('deliver', 'DISPATCHED', 'DELIVERED', 'deliveredAt', undefined, true)

// ---------------------------------------------------------------------------
// Changing an order
// ---------------------------------------------------------------------------

const editSchema = versionSchema.extend({
  items: placeSchema.shape.items,
  notes: optionalText(500),
})

ordersRouter.put('/:id', requireAny('orders.own', 'orders.manage'), async (req, res) => {
  const actor = actorOf(req)
  const id = parseId(req.params.id, 'Order not found.')
  const { version, items, notes } = editSchema.parse(req.body)
  await db.$transaction(async (tx) => {
    const visible = await tx.order.findFirst({ where: { id, AND: visibleOrders(actor) }, select: { id: true } })
    if (!visible) throw notFound('Order not found.')
    const order = await lockOrder(tx, id, version)
    const invoice = await tx.invoice.findUnique({ where: { orderId: id }, select: { number: true } })
    if (!actionsFor(actor, { ...order, invoice }).edit) {
      throw conflict(
        invoice || ['DISPATCHED', 'DELIVERED', 'CANCELLED'].includes(order.status)
          ? 'This order can no longer be changed.'
          : 'Only the office can change an order after it is confirmed.',
      )
    }
    const priced = await priceLines(tx, qtyMap(items))
    if (priced.total.lt(order.paidAmount)) {
      throw badRequest('Please check the highlighted fields.', {
        items: `The new total ${priced.total.toFixed(2)} is less than the ${order.paidAmount.toFixed(2)} already paid.`,
      })
    }
    if (order.status === 'CONFIRMED') {
      const productIds = [...new Set(items.map((i) => i.productId))]
      const wanted = [...qtyMap(items)].map(([productId, qty]) => {
        const line = priced.lines.find((l) => l.product.connect?.id === productId)!
        return { productId, productName: line.productName, packSize: line.packSize, qty }
      })
      const short = shortages({ items: wanted }, await usableStock(tx, productIds))
      if (short.length) throw conflict(`Not enough stock. ${short.join('; ')}.`)
    }
    const before = order.items.map((i) => ({ productId: i.productId, qty: i.qty }))
    await tx.orderItem.deleteMany({ where: { orderId: id } })
    await tx.order.update({
      where: { id },
      data: {
        notes,
        subtotal: priced.subtotal,
        gstAmount: priced.gstAmount,
        total: priced.total,
        version: { increment: 1 },
        items: { create: priced.lines },
      },
    })
    await audit(tx, actor.id, 'order.changed', id, {
      number: orderNo(order.number),
      before: { total: order.total.toFixed(2), items: before },
      after: { total: priced.total.toFixed(2), items: [...qtyMap(items)].map(([productId, qty]) => ({ productId, qty })) },
    })
  })
  res.json({ ok: true })
})

const cancelSchema = versionSchema.extend({
  reason: z.string().trim().min(3, 'Enter the reason.').max(300, 'Use at most 300 characters.'),
})

ordersRouter.post('/:id/cancel', requireAny('orders.own', 'orders.manage'), async (req, res) => {
  const actor = actorOf(req)
  const id = parseId(req.params.id, 'Order not found.')
  const { version, reason } = cancelSchema.parse(req.body)
  await db.$transaction(async (tx) => {
    const visible = await tx.order.findFirst({ where: { id, AND: visibleOrders(actor) }, select: { id: true } })
    if (!visible) throw notFound('Order not found.')
    const order = await lockOrder(tx, id, version)
    if (!actionsFor(actor, order).cancel) {
      if (!order.paidAmount.isZero()) throw conflict('An order with payments cannot be cancelled.')
      throw conflict(
        actor.permissions.has('orders.manage')
          ? 'Only placed or confirmed orders can be cancelled.'
          : 'You can cancel only your own orders that are not confirmed yet.',
      )
    }
    await tx.order.update({
      where: { id },
      data: { status: 'CANCELLED', cancelledAt: new Date(), cancelReason: reason, version: { increment: 1 } },
    })
    await audit(tx, actor.id, 'order.cancelled', id, { number: orderNo(order.number), reason })
  })
  res.json({ ok: true })
})

// ---------------------------------------------------------------------------
// Payments
// ---------------------------------------------------------------------------

const paymentSchema = z.object({
  amount: z
    .string()
    .trim()
    .regex(/^-?\d{1,8}(\.\d{1,2})?$/, 'Enter an amount such as 1200 or 1200.50.')
    .refine((value) => Number(value) !== 0, 'Enter an amount.'),
  mode: z.enum(PaymentMode, 'Choose how it was paid.'),
  receivedOn: dateSchema.refine((date) => date <= today(), 'The date cannot be in the future.'),
  reference: optionalText(80),
  note: optionalText(300),
  requestId: z.uuid(),
})

ordersRouter.post('/:id/payments', requireAny('payments.manage'), async (req, res) => {
  const actor = actorOf(req)
  const orderId = parseId(req.params.id, 'Order not found.')
  const data = paymentSchema.parse(req.body)
  const amount = new D(data.amount)
  const alreadyDone = () => db.payment.findFirst({ where: { requestId: data.requestId, orderId, recordedById: actor.id } })

  if (!(await alreadyDone())) {
    try {
      await db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM orders WHERE id = ${orderId}::uuid FOR UPDATE`
        const order = await tx.order.findUnique({ where: { id: orderId } })
        if (!order) throw notFound('Order not found.')
        if (order.status === 'CANCELLED') throw conflict('Payments cannot be recorded for a cancelled order.')
        const paid = order.paidAmount.plus(amount)
        if (amount.isNegative()) {
          // A correction undoes money recorded by mistake; only Admin-level users make it, with a note.
          if (!actor.permissions.has('orders.manage')) throw badRequest('Please check the highlighted fields.', { amount: 'Enter an amount above zero.' })
          if (!data.note) throw badRequest('Please check the highlighted fields.', { note: 'Explain the correction.' })
          if (paid.isNegative()) {
            throw badRequest('Please check the highlighted fields.', { amount: `At most ${order.paidAmount.toFixed(2)} can be reversed.` })
          }
        } else if (paid.gt(order.total)) {
          throw badRequest('Please check the highlighted fields.', {
            amount: `Only ${order.total.minus(order.paidAmount).toFixed(2)} is due on this order.`,
          })
        }
        const payment = await tx.payment.create({ data: { ...data, amount, orderId, recordedById: actor.id } })
        await tx.order.update({ where: { id: orderId }, data: { paidAmount: paid } })
        await audit(tx, actor.id, amount.isNegative() ? 'payment.corrected' : 'payment.recorded', orderId, {
          paymentId: payment.id,
          number: orderNo(order.number),
          amount: amount.toFixed(2),
          mode: data.mode,
        })
      })
    } catch (error) {
      if (!(await alreadyDone())) throw error
    }
  }
  res.status(201).json({ ok: true })
})

const paymentListSchema = z.object({
  mode: z.enum(PaymentMode).optional().catch(undefined),
  from: dateSchema.optional().catch(undefined),
  to: dateSchema.optional().catch(undefined),
  page: pageSchema,
})

paymentsRouter.get('/', requireAny('payments.manage', 'reports.view'), async (req, res) => {
  const { mode, from, to, page } = paymentListSchema.parse(req.query)
  const where: Prisma.PaymentWhereInput = { mode, receivedOn: { gte: from, lte: to } }
  const [total, sum, payments] = await Promise.all([
    db.payment.count({ where }),
    db.payment.aggregate({ where, _sum: { amount: true } }),
    db.payment.findMany({
      where,
      include: {
        recordedBy: { select: { fullName: true } },
        order: { select: { id: true, number: true, doctor: { select: { name: true, clinicName: true } }, mr: { select: { fullName: true } } } },
      },
      orderBy: [{ receivedOn: 'desc' }, { createdAt: 'desc' }],
      ...pageOf(page),
    }),
  ])
  res.json({
    total,
    pageSize: PAGE_SIZE,
    sum: (sum._sum.amount ?? ZERO).toFixed(2),
    payments: payments.map((p) => ({
      id: p.id,
      amount: p.amount.toFixed(2),
      mode: p.mode,
      receivedOn: toDateString(p.receivedOn),
      reference: p.reference,
      note: p.note,
      by: p.recordedBy.fullName,
      order: { id: p.order.id, number: orderNo(p.order.number), doctor: p.order.doctor, mr: p.order.mr.fullName },
    })),
  })
})

/** Doctors an MR may order for, with the products and prices they may order. */
ordersRouter.get('/new/options', requireAny('orders.own', 'orders.manage'), async (req, res) => {
  const actor = actorOf(req)
  const [doctors, products] = await Promise.all([
    db.doctor.findMany({
      where: { assignedMrId: actor.id, status: 'APPROVED' },
      select: { id: true, name: true, clinicName: true, city: true },
      orderBy: { name: 'asc' },
    }),
    db.product.findMany({ where: { isActive: true }, orderBy: [{ name: 'asc' }, { packSize: 'asc' }] }),
  ])
  res.json({
    doctors,
    products: products.map((p) => ({ id: p.id, name: p.name, packSize: p.packSize, price: p.price.toFixed(2), gstRate: p.gstRate.toString() })),
  })
})

