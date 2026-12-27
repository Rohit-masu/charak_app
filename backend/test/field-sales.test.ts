import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, before, test } from 'node:test'
import { db } from '../src/db.js'
import { addDays, today, toDateString } from '../src/lib/dates.js'
import { addUser, Client, loginAs, reset, shutDown, userIds } from './helpers.js'

let admin: Client
let mr1: Client
let mr2: Client
let tl1: Client
let accounts: Client
let doctorId: string
let pendingDoctorId: string
let capsuleId: string
let powderId: string

const fieldsOf = (res: { body: any }) => Object.keys(res.body.error?.fields ?? {}).sort()
const HERE = { lat: 28.6, lng: 77.2, accuracyM: 15.6 }
const order = async (client: Client, id: string) => (await client.call('GET', `/orders/${id}`)).body.order
const place = (client: Client, over: object = {}) =>
  client.call('POST', '/orders', {
    doctorId,
    items: [{ productId: capsuleId, qty: 3 }, { productId: powderId, qty: 1 }],
    notes: '',
    requestId: randomUUID(),
    ...over,
  })
async function step(client: Client, id: string, action: string, body: object = {}) {
  const { version } = await db.order.findUniqueOrThrow({ where: { id } })
  return client.call('POST', `/orders/${id}/${action}`, { version, ...body })
}
const pay = (client: Client, id: string, amount: string, over: object = {}) =>
  client.call('POST', `/orders/${id}/payments`, {
    amount, mode: 'UPI', receivedOn: toDateString(today()), reference: 'UTR123', note: '', requestId: randomUUID(), ...over,
  })

before(async () => {
  await reset([
    ['ADMIN', []],
    ['TL', ['team.view', 'orders.team', 'attendance.own', 'attendance.team', 'tasks.own', 'tasks.team', 'targets.own', 'targets.team']],
    ['MR', ['orders.own', 'attendance.own', 'tasks.own', 'targets.own', 'doctors.own', 'visits.own']],
    ['ACCOUNTS', ['payments.manage']],
  ])
  await addUser('admin', ['ADMIN'])
  await addUser('mr1', ['MR'])
  await addUser('mr2', ['MR'])
  await addUser('tl1', ['TL'])
  await addUser('accounts', ['ACCOUNTS'])
  await db.teamAssignment.create({ data: { leaderId: userIds.tl1!, memberId: userIds.mr1! } })
  admin = await loginAs('admin')
  mr1 = await loginAs('mr1')
  mr2 = await loginAs('mr2')
  tl1 = await loginAs('tl1')
  accounts = await loginAs('accounts')

  const doctor = (status: 'APPROVED' | 'PENDING') =>
    db.doctor.create({
      data: {
        name: 'Dr Order', clinicName: 'Clinic', phone: '9876543210', city: 'Delhi', status, consentAt: new Date(),
        assignedMrId: userIds.mr1!, createdById: userIds.mr1!, requestId: randomUUID(),
        ...(status === 'APPROVED' && { decidedById: userIds.admin!, decidedAt: new Date() }),
      },
    })
  doctorId = (await doctor('APPROVED')).id
  pendingDoctorId = (await doctor('PENDING')).id
  capsuleId = (await db.product.create({ data: { name: 'Rati Shakti Capsule', packSize: '30 caps', price: '1250.50', gstRate: '5' } })).id
  powderId = (await db.product.create({ data: { name: 'Rati Shakti Powder', price: '800', gstRate: '12' } })).id
  // Capsule: the batch expiring later was added first; dispatch must still take the earlier one first.
  await db.productBatch.createMany({
    data: [
      { productId: capsuleId, batchNo: 'C-LATE', expiryDate: addDays(today(), 400), qtyAvailable: 10 },
      { productId: capsuleId, batchNo: 'C-SOON', expiryDate: addDays(today(), 30), qtyAvailable: 2 },
      { productId: capsuleId, batchNo: 'C-OLD', expiryDate: addDays(today(), -1), qtyAvailable: 50 },
      { productId: powderId, batchNo: 'P-1', expiryDate: addDays(today(), 200), qtyAvailable: 5 },
    ],
  })
})
after(shutDown)

test('an order is priced by the server, with GST per product', async () => {
  const res = await place(mr1)
  assert.equal(res.status, 201, JSON.stringify(res.body))
  const o = await order(mr1, res.body.id)
  // 3 × 1250.50 = 3751.50, GST 5% = 187.58 (rounded); 800 + 12% = 96.
  assert.equal(o.subtotal, '4551.50')
  assert.equal(o.gstAmount, '283.58')
  assert.equal(o.total, '4835.08')
  assert.equal(o.payment, 'UNPAID')
  assert.equal(o.number, 'ORD-000001')
  assert.equal(o.actions.cancel, true)
  assert.equal(o.actions.confirm, false)
})

test('a repeated request makes one order, and only approved own doctors can order', async () => {
  const requestId = randomUUID()
  const [a, b] = await Promise.all([place(mr1, { requestId }), place(mr1, { requestId })])
  assert.equal(a.body.id, b.body.id)
  assert.equal((await place(mr1, { doctorId: pendingDoctorId })).status, 409)
  assert.equal((await place(mr2)).status, 404)
  assert.equal((await place(tl1)).status, 403)
  assert.equal((await place(mr1, { items: [] })).status, 400)
})

test('a Team Leader sees the team’s orders without rupee amounts', async () => {
  const list = (await tl1.call('GET', '/orders')).body.orders
  assert.ok(list.length >= 1)
  assert.equal(list[0].total, undefined)
  const detail = await order(tl1, list[0].id)
  assert.equal(detail.total, undefined)
  assert.equal(detail.items[0].unitPrice, undefined)
  assert.equal((await mr2.call('GET', `/orders/${list[0].id}`)).status, 404)
})

test('confirm and dispatch take stock from the batch that expires first, never an expired one', async () => {
  const id = (await place(mr1, { items: [{ productId: capsuleId, qty: 5 }] })).body.id
  assert.equal((await step(mr1, id, 'confirm')).status, 403)
  assert.equal((await step(admin, id, 'dispatch')).status, 409)
  assert.equal((await step(admin, id, 'confirm')).status, 200)
  assert.equal((await admin.call('POST', `/orders/${id}/confirm`, { version: 1 })).status, 409)
  assert.equal((await step(admin, id, 'dispatch')).status, 200)
  const batches = Object.fromEntries((await db.productBatch.findMany()).map((b) => [b.batchNo, b.qtyAvailable]))
  assert.deepEqual(batches, { 'C-LATE': 7, 'C-SOON': 0, 'C-OLD': 50, 'P-1': 5 })
  const o = await order(admin, id)
  assert.deepEqual(o.items[0].batches.map((b: any) => [b.batchNo, b.qty]), [['C-SOON', 2], ['C-LATE', 3]])
  assert.equal(o.actions.cancel, false)
  assert.equal((await step(admin, id, 'cancel', { reason: 'Changed mind' })).status, 409)
  assert.equal((await step(admin, id, 'deliver')).status, 200)
})

test('an order cannot be confirmed without enough usable stock', async () => {
  const id = (await place(mr1, { items: [{ productId: capsuleId, qty: 8 }] })).body.id
  const res = await step(admin, id, 'confirm')
  assert.equal(res.status, 409)
  assert.match(res.body.error.message, /7 available, 8 needed/)
  assert.equal((await step(mr2, id, 'cancel', { reason: 'Not mine' })).status, 404)
  assert.equal((await step(mr1, id, 'cancel', { reason: 'Wrong qty' })).status, 200)
  assert.equal((await order(mr1, id)).status, 'CANCELLED')
})

test('payments can never be more than what is due', async () => {
  const id = (await place(mr1, { items: [{ productId: powderId, qty: 1 }] })).body.id // 896.00
  assert.equal((await pay(mr1, id, '100')).status, 403)
  assert.equal((await pay(accounts, id, '500')).status, 201)
  const over = await pay(accounts, id, '400')
  assert.equal(over.status, 400)
  assert.match(over.body.error.fields.amount, /396\.00/)
  assert.deepEqual(fieldsOf(await pay(accounts, id, '-50')), ['amount'])
  assert.deepEqual(fieldsOf(await pay(admin, id, '-50')), ['note'])
  assert.equal((await pay(admin, id, '-50', { note: 'Typed wrong amount' })).status, 201)
  assert.equal((await pay(accounts, id, '446')).status, 201)
  const o = await order(accounts, id)
  assert.equal(o.payment, 'PAID')
  assert.equal(o.dueAmount, '0.00')
  // An order with money on it cannot be cancelled.
  assert.equal((await step(admin, id, 'cancel', { reason: 'Test' })).status, 409)
  const listed = (await accounts.call('GET', '/payments')).body
  assert.equal(listed.sum, '896.00')
  assert.equal((await accounts.call('GET', '/orders?payment=PAID')).body.orders.length, 1)
})

test('attendance: one start per day, location needed, supervisors see who has not started', async () => {
  assert.equal((await mr1.call('POST', '/attendance/start', {})).status, 400)
  assert.equal((await mr1.call('POST', '/attendance/end', { location: HERE })).status, 409)
  assert.equal((await mr1.call('POST', '/attendance/start', { location: HERE })).status, 201)
  assert.equal((await mr1.call('POST', '/attendance/start', { location: HERE })).status, 201)
  assert.equal(await db.attendance.count(), 1)
  assert.equal((await mr1.call('POST', '/attendance/end', { location: HERE })).status, 200)
  const mine = (await mr1.call('GET', '/attendance/today')).body.attendance
  assert.equal(mine.start.accuracyM, 16)
  assert.ok(mine.endAt)
  const day = (await tl1.call('GET', '/attendance/day')).body
  assert.deepEqual(day.attendance.map((a: any) => a.user.id), [userIds.mr1])
  assert.deepEqual(day.notStarted, [])
  const all = (await admin.call('GET', '/attendance/day')).body
  assert.deepEqual(all.notStarted.map((p: any) => p.id).sort(), [userIds.mr2, userIds.tl1].sort())
  assert.equal((await mr1.call('GET', '/attendance/day')).status, 403)
})

test('tasks: a Team Leader gives tasks only to the team, and only the assignee completes', async () => {
  const give = (client: Client, over: object = {}) =>
    client.call('POST', '/tasks', { assigneeId: userIds.mr1, title: 'Visit Dr Order', details: '', dueDate: '', doctorId: '', requestId: randomUUID(), ...over })
  assert.deepEqual(fieldsOf(await give(tl1, { assigneeId: userIds.mr2 })), ['assigneeId'])
  assert.deepEqual(fieldsOf(await give(tl1, { dueDate: toDateString(addDays(today(), -1)) })), ['dueDate'])
  assert.equal((await give(mr1)).status, 403)
  assert.equal((await give(tl1, { dueDate: toDateString(today()) })).status, 201)
  const [task] = (await mr1.call('GET', '/tasks?scope=mine')).body.tasks
  assert.equal(task.canComplete, true)
  assert.equal(task.canCancel, false)
  assert.equal((await mr2.call('GET', '/tasks')).body.tasks.length, 0)
  assert.equal((await tl1.call('POST', `/tasks/${task.id}/done`, { note: '' })).status, 409)
  assert.equal((await mr1.call('POST', `/tasks/${task.id}/done`, { note: 'Met him' })).status, 200)
  assert.equal((await mr1.call('POST', `/tasks/${task.id}/done`, { note: '' })).status, 409)
})

test('targets: progress counts orders that are not cancelled; Team Leaders see no rupees', async () => {
  const month = toDateString(today()).slice(0, 7)
  assert.equal((await tl1.call('PUT', '/targets', { userId: userIds.mr1, month, visits: 20, orderValue: '' })).status, 403)
  assert.equal((await admin.call('PUT', '/targets', { userId: userIds.mr1, month, visits: 20, orderValue: '10000' })).status, 200)
  assert.equal((await admin.call('PUT', '/targets', { userId: userIds.mr1, month, visits: 25, orderValue: '20000' })).status, 200)
  const expected = await db.order.aggregate({ where: { mrId: userIds.mr1, status: { not: 'CANCELLED' } }, _sum: { total: true }, _count: true })
  const [mine] = (await mr1.call('GET', `/targets?month=${month}`)).body.targets
  assert.equal(mine.visits.target, 25)
  assert.equal(mine.orders, expected._count)
  assert.equal(mine.orderValue.done, expected._sum.total!.toFixed(2))
  const [team] = (await tl1.call('GET', `/targets?month=${month}`)).body.targets
  assert.equal(team.orderValue, undefined)
  assert.equal((await mr2.call('GET', `/targets?month=${month}`)).body.targets.length, 0)
})

test('reports: summary and CSV are for Admin only, and CSV cells cannot run formulas', async () => {
  assert.equal((await tl1.call('GET', '/reports/summary')).status, 403)
  const summary = (await admin.call('GET', '/reports/summary')).body
  assert.equal(summary.days.length, 30)
  assert.ok(summary.orders.count >= 3)
  assert.equal(summary.received, '896.00')
  assert.ok(summary.people.some((p: any) => p.id === userIds.mr1))
  await db.user.update({ where: { id: userIds.mr1 }, data: { fullName: '=cmd|calc' } })
  const csv = await admin.call('GET', '/reports/export/orders')
  const text = Buffer.from(csv.body).toString('utf8')
  assert.ok(text.startsWith('﻿Order,Placed'))
  assert.ok(text.includes(",'=cmd|calc,"))
  assert.equal((await admin.call('GET', '/reports/summary?from=2026-01-10&to=2026-01-01')).status, 400)
})

test('website: Admin edits content; the public endpoint shows only what is published', async () => {
  const product = (slug: string, over: object = {}) =>
    admin.call('POST', '/website/products', { slug, name: `P ${slug}`, category: 'Capsule', price: '1000', mrp: '', ...over })
  assert.equal((await product('cap')).status, 201)
  assert.equal((await product('pow', { price: '500' })).status, 201)
  assert.deepEqual(fieldsOf(await product('cap')), ['slug'])
  assert.deepEqual(fieldsOf(await product('Bad Slug')), ['slug'])
  assert.deepEqual(fieldsOf(await product('x', { price: '900', mrp: '800' })), ['mrp'])
  assert.equal((await mr1.call('GET', '/website/products')).status, 403)

  const offer = { slug: 'combo', title: 'Combo', items: ['cap', 'pow'], price: '1400' }
  assert.deepEqual(fieldsOf(await admin.call('POST', '/website/offers', { ...offer, price: '1500' })), ['price'])
  assert.deepEqual(fieldsOf(await admin.call('POST', '/website/offers', { ...offer, items: ['cap', 'nope'] })), ['items'])
  assert.equal((await admin.call('POST', '/website/offers', offer)).status, 201)

  assert.deepEqual(fieldsOf(await admin.call('PUT', '/website/settings/contact', { whatsappNumber: '9711', phoneDisplay: '+91', email: 'x', address: '', hours: '' })).sort(), ['email', 'phoneDisplay', 'whatsappNumber'])
  assert.equal((await admin.call('PUT', '/website/settings/announcements', { lines: ['Free consultation'] })).status, 200)
  assert.equal((await admin.call('PUT', '/website/settings/secret', {})).status, 404)

  const visitor = new Client()
  let site = await visitor.call('GET', '/public/site', undefined, 'https://www.ayurvedacharak.com')
  assert.equal(site.status, 200)
  assert.deepEqual(site.body.products.map((p: any) => p.id), ['cap', 'pow'])
  assert.equal(site.body.offers[0].price, 1400)
  assert.deepEqual(site.body.announcements.lines, ['Free consultation'])

  // Hiding a product hides it and every offer that needs it.
  const pow = (await admin.call('GET', '/website/products')).body.products.find((p: any) => p.slug === 'pow')
  assert.equal((await admin.call('PUT', `/website/products/${pow.id}`, { ...pow, isPublished: false })).status, 200)
  site = await visitor.call('GET', '/public/site')
  assert.deepEqual(site.body.products.map((p: any) => p.id), ['cap'])
  assert.deepEqual(site.body.offers, [])
  // The public part never accepts changes.
  assert.equal((await visitor.call('POST', '/public/site', {}, 'https://evil.example')).status, 404)
})

test('website images: only real images are stored, and are served to anyone', async () => {
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(200, 1)])
  assert.equal((await admin.upload('/website/media', Buffer.alloc(200, 1), 'image/png')).status, 400)
  const up = await admin.upload('/website/media', png, 'image/png')
  assert.equal(up.status, 201)
  const image = await new Client().call('GET', `/public/media/${up.body.id}`)
  assert.equal(image.status, 200)
  assert.equal(Buffer.from(image.body).length, png.length)
})

test('orders can be changed before dispatch: by the MR until confirmed, then only by the office', async () => {
  const id = (await place(mr1, { items: [{ productId: powderId, qty: 1 }] })).body.id
  const edit = async (client: Client, items: object[], notes = '') => {
    const { version } = await db.order.findUniqueOrThrow({ where: { id } })
    return client.call('PUT', `/orders/${id}`, { version, items, notes })
  }
  assert.equal((await edit(mr1, [{ productId: powderId, qty: 2 }], 'Two jars')).status, 200)
  let o = await order(mr1, id)
  assert.equal(o.total, '1792.00') // 2 × 800 + 12% GST
  assert.equal(o.notes, 'Two jars')
  assert.equal(o.actions.edit, true)
  assert.equal((await edit(mr2, [{ productId: powderId, qty: 1 }])).status, 404)
  assert.equal((await step(admin, id, 'confirm')).status, 200)
  assert.equal((await edit(mr1, [{ productId: powderId, qty: 1 }])).status, 409)
  assert.equal((await pay(accounts, id, '1000')).status, 201)
  assert.deepEqual(fieldsOf(await edit(admin, [{ productId: powderId, qty: 1 }])), ['items']) // 896 < 1000 paid
  assert.equal((await edit(admin, [{ productId: powderId, qty: 3 }])).status, 200)
  o = await order(admin, id)
  assert.equal(o.total, '2688.00')
  assert.equal(o.items[0].qty, 3)
})

test('the MR marks their own dispatched order delivered; invoices are numbered per financial year', async () => {
  const issue = (client: Client, id: string, over: object = {}) =>
    client.call('POST', `/invoices/order/${id}`, { buyerName: 'Clinic (Dr Order)', buyerAddress: 'Delhi 110005', buyerGstin: '', placeOfSupply: '07', ...over })
  const a = (await place(mr1, { items: [{ productId: powderId, qty: 1 }] })).body.id
  const b = (await place(mr1, { items: [{ productId: powderId, qty: 1 }] })).body.id
  for (const id of [a, b]) {
    assert.equal((await step(admin, id, 'confirm')).status, 200)
  }
  assert.equal((await issue(admin, a)).status, 409) // needs company details
  const business = {
    legalName: 'Charak Ayurveda Pvt Ltd', address: 'Plot 3, Mohan Garden, New Delhi 110059', gstin: '07ABCDE1234F1Z5',
    udyam: 'UDYAM-DL-01-0012345', phone: '', email: 'official@ayurvedacharak.com', invoicePrefix: 'CA',
  }
  assert.deepEqual(fieldsOf(await admin.call('PUT', '/invoices/business', { ...business, gstin: '07ABC' })), ['gstin'])
  assert.equal((await mr1.call('PUT', '/invoices/business', business)).status, 403)
  assert.equal((await admin.call('PUT', '/invoices/business', business)).status, 200)
  assert.equal((await issue(admin, a)).status, 409) // not dispatched yet
  for (const id of [a, b]) assert.equal((await step(admin, id, 'dispatch')).status, 200)

  assert.equal((await step(mr2, a, 'deliver')).status, 404) // another MR's order does not exist for them
  assert.equal((await step(mr1, a, 'deliver')).status, 200)
  assert.equal((await order(mr1, a)).status, 'DELIVERED')

  const fy = (() => {
    const d = new Date(Date.now() + 5.5 * 3_600_000)
    const start = d.getUTCMonth() >= 3 ? d.getUTCFullYear() : d.getUTCFullYear() - 1
    return `${start}-${String((start + 1) % 100).padStart(2, '0')}`
  })()
  assert.equal((await issue(mr1, a)).status, 403)
  assert.equal((await issue(admin, a)).body.number, `CA/${fy}/0001`)
  assert.equal((await issue(admin, a)).body.number, `CA/${fy}/0001`) // a repeat shows the same invoice
  assert.deepEqual(fieldsOf(await issue(admin, b, { buyerGstin: '27ABCDE1234F1Z5', placeOfSupply: '07' })), ['placeOfSupply'])
  assert.equal((await issue(admin, b, { buyerGstin: '27ABCDE1234F1Z5', placeOfSupply: '27' })).body.number, `CA/${fy}/0002`)

  const same = (await mr1.call('GET', `/invoices/order/${a}`)).body.invoice
  assert.equal(same.intraState, true)
  assert.deepEqual([same.totals.taxable, same.totals.cgst, same.totals.sgst, same.totals.igst], ['800.00', '48.00', '48.00', null])
  assert.equal(same.totals.words, 'Rupees Eight Hundred Ninety Six Only')
  assert.equal(same.seller.gstin, '07ABCDE1234F1Z5')
  const other = (await admin.call('GET', `/invoices/order/${b}`)).body.invoice
  assert.deepEqual([other.intraState, other.totals.igst, other.placeOfSupply.name], [false, '96.00', 'Maharashtra'])
  assert.equal((await tl1.call('GET', `/invoices/order/${a}`)).status, 404) // no rupees for a Team Leader
  assert.equal((await order(admin, a)).actions.edit, false)

  const site = (await new Client().call('GET', '/public/site')).body
  assert.deepEqual(site.business, { legalName: 'Charak Ayurveda Pvt Ltd', gstin: '07ABCDE1234F1Z5', udyam: 'UDYAM-DL-01-0012345' })
})
