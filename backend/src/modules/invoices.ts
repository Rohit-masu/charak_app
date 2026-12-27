import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db.js'
import { seesOrderAmounts, visibleOrders } from '../lib/access.js'
import { audit } from '../lib/audit.js'
import { today, toDateString } from '../lib/dates.js'
import { badRequest, conflict, notFound } from '../lib/errors.js'
import { parseId } from '../lib/fields.js'
import { financialYear, GST_STATES, gstinSchema, optionalGstin, rupeesInWords, stateCodeSchema } from '../lib/gst.js'
import { actorOf, requireAny } from '../middleware/auth.js'
import { Prisma } from '../generated/prisma/client.js'
import { orderNo } from './orders.js'

/** Company details for invoices, and GST invoices for orders. */
export const invoicesRouter = Router()

const D = Prisma.Decimal
const line = (max: number) => z.string().trim().max(max, `Use at most ${max} characters.`)

/** The seller on every invoice. GSTIN and MSME (Udyam) number are also shown on the public website. */
export const businessSchema = z.object({
  legalName: line(120).min(3, 'Enter the registered company name.'),
  tradeName: line(80).default(''),
  address: line(300).min(10, 'Enter the registered address.'),
  gstin: gstinSchema,
  udyam: z
    .union([z.literal(''), z.string().trim().toUpperCase().regex(/^UDYAM-[A-Z]{2}-\d{2}-\d{7}$/, 'Enter it as UDYAM-DL-01-0012345.')])
    .default(''),
  phone: line(30).default(''),
  email: z.union([z.literal(''), z.email('Enter a valid email.')]).default(''),
  bankName: line(80).default(''),
  accountName: line(120).default(''),
  accountNumber: z.union([z.literal(''), z.string().trim().regex(/^\d{6,20}$/, 'Use 6 to 20 digits.')]).default(''),
  ifsc: z
    .union([z.literal(''), z.string().trim().toUpperCase().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'Enter the 11-character IFSC.')])
    .default(''),
  upiId: line(60).default(''),
  invoicePrefix: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{1,6}$/, 'Use 1 to 6 letters or digits, such as CA.')
    .default('CA'),
  terms: line(600).default(''),
})
export type Business = z.infer<typeof businessSchema>

export async function loadBusiness() {
  const row = await db.siteSetting.findUnique({ where: { key: 'business' } })
  const parsed = businessSchema.safeParse(row?.value)
  return parsed.success ? parsed.data : null
}

const mayManage = requireAny('orders.manage')

invoicesRouter.get('/business', mayManage, async (_req, res) => {
  const row = await db.siteSetting.findUnique({ where: { key: 'business' }, include: { updatedBy: { select: { fullName: true } } } })
  res.json({ business: row?.value ?? null, updatedAt: row?.updatedAt ?? null, by: row?.updatedBy?.fullName ?? null, states: GST_STATES })
})

invoicesRouter.put('/business', mayManage, async (req, res) => {
  const actor = actorOf(req)
  const value = businessSchema.parse(req.body)
  await db.$transaction(async (tx) => {
    await tx.siteSetting.upsert({
      where: { key: 'business' },
      create: { key: 'business', value, updatedById: actor.id },
      update: { value, updatedById: actor.id },
    })
    await audit(tx, actor.id, 'business.changed', 'business', { gstin: value.gstin })
  })
  res.json({ ok: true })
})

// ---------------------------------------------------------------------------
// Issuing
// ---------------------------------------------------------------------------

const issueSchema = z.object({
  buyerName: line(160).min(2, 'Enter the buyer name.'),
  buyerAddress: line(400).min(5, 'Enter the buyer address.'),
  buyerGstin: optionalGstin,
  placeOfSupply: stateCodeSchema,
})

/** What the issue form starts with: the doctor's clinic and the seller's state. */
invoicesRouter.get('/order/:orderId/draft', mayManage, async (req, res) => {
  const orderId = parseId(req.params.orderId, 'Order not found.')
  const order = await db.order.findUnique({ where: { id: orderId }, include: { doctor: true } })
  if (!order) throw notFound('Order not found.')
  const business = await loadBusiness()
  const d = order.doctor
  res.json({
    ready: !!business,
    draft: {
      buyerName: `${d.clinicName} (${d.name})`,
      buyerAddress: [d.address, d.area, d.city, d.pincode].filter(Boolean).join(', '),
      buyerGstin: '',
      placeOfSupply: business?.gstin.slice(0, 2) ?? '07',
    },
    states: GST_STATES,
  })
})

invoicesRouter.post('/order/:orderId', mayManage, async (req, res) => {
  const actor = actorOf(req)
  const orderId = parseId(req.params.orderId, 'Order not found.')
  const data = issueSchema.parse(req.body)
  const business = await loadBusiness()
  if (!business) throw conflict('Fill in the company details under Sales → Invoice settings first.')
  if (data.buyerGstin && data.buyerGstin.slice(0, 2) !== data.placeOfSupply) {
    throw badRequest('Please check the highlighted fields.', { placeOfSupply: 'The place of supply must match the state in the buyer GSTIN.' })
  }
  const invoice = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM orders WHERE id = ${orderId}::uuid FOR UPDATE`
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { invoice: true } })
    if (!order) throw notFound('Order not found.')
    if (order.invoice) return order.invoice // a repeat click shows the same invoice
    if (!['DISPATCHED', 'DELIVERED'].includes(order.status)) throw conflict('An invoice is made once the order is dispatched.')
    const date = today()
    const fy = financialYear(date)
    // One statement adds 1 to the year's counter, so two invoices can never get the same number.
    const counter = await tx.$queryRaw<{ last: number }[]>`
      INSERT INTO invoice_counters (financial_year, last) VALUES (${fy}, 1)
      ON CONFLICT (financial_year) DO UPDATE SET last = invoice_counters.last + 1 RETURNING last`
    const last = Number(counter[0]!.last)
    const created = await tx.invoice.create({
      data: {
        orderId,
        number: `${business.invoicePrefix}/${fy}/${String(last).padStart(4, '0')}`,
        financialYear: fy,
        sequence: last,
        invoiceDate: date,
        seller: business,
        buyerName: data.buyerName,
        buyerAddress: data.buyerAddress,
        buyerGstin: data.buyerGstin,
        placeOfSupply: data.placeOfSupply,
        intraState: data.placeOfSupply === business.gstin.slice(0, 2),
        issuedById: actor.id,
      },
    })
    await audit(tx, actor.id, 'invoice.issued', created.id, { number: created.number, order: orderNo(order.number) })
    return created
  })
  res.status(201).json({ number: invoice.number })
})

// ---------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------

const half = (amount: Prisma.Decimal) => {
  const cgst = amount.dividedBy(2).toDecimalPlaces(2, D.ROUND_HALF_UP)
  return { cgst, sgst: amount.minus(cgst) }
}

invoicesRouter.get('/order/:orderId', requireAny('orders.own', 'orders.team', 'orders.manage', 'payments.manage', 'reports.view'), async (req, res) => {
  const actor = actorOf(req)
  const orderId = parseId(req.params.orderId, 'Order not found.')
  const order = await db.order.findFirst({
    where: { id: orderId, AND: visibleOrders(actor) },
    include: { invoice: true, items: { orderBy: { productName: 'asc' }, include: { product: { select: { hsn: true } } } } },
  })
  if (!order || !order.invoice || !seesOrderAmounts(actor, order)) throw notFound('Invoice not found.')
  const inv = order.invoice
  const intra = inv.intraState
  const lines = order.items.map((i) => {
    const tax = intra ? half(i.gstAmount) : null
    return {
      name: `${i.productName} ${i.packSize}`.trim(),
      hsn: i.hsn ?? i.product.hsn ?? '',
      qty: i.qty,
      rate: i.unitPrice.toFixed(2),
      taxable: i.lineTotal.toFixed(2),
      gstRate: i.gstRate.toString(),
      cgst: tax?.cgst.toFixed(2) ?? null,
      sgst: tax?.sgst.toFixed(2) ?? null,
      igst: intra ? null : i.gstAmount.toFixed(2),
      total: i.lineTotal.plus(i.gstAmount).toFixed(2),
    }
  })
  const taxTotal = intra ? half(order.gstAmount) : null
  res.json({
    invoice: {
      number: inv.number,
      date: toDateString(inv.invoiceDate),
      order: orderNo(order.number),
      seller: inv.seller,
      buyer: { name: inv.buyerName, address: inv.buyerAddress, gstin: inv.buyerGstin },
      placeOfSupply: { code: inv.placeOfSupply, name: GST_STATES[inv.placeOfSupply] ?? inv.placeOfSupply },
      intraState: intra,
      lines,
      totals: {
        taxable: order.subtotal.toFixed(2),
        cgst: taxTotal?.cgst.toFixed(2) ?? null,
        sgst: taxTotal?.sgst.toFixed(2) ?? null,
        igst: intra ? null : order.gstAmount.toFixed(2),
        gst: order.gstAmount.toFixed(2),
        total: order.total.toFixed(2),
        words: rupeesInWords(order.total.toFixed(2)),
      },
      paid: order.paidAmount.toFixed(2),
      due: order.total.minus(order.paidAmount).toFixed(2),
    },
  })
})

