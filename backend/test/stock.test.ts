import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, before, test } from 'node:test'
import { db } from '../src/db.js'
import { addDays, today, toDateString } from '../src/lib/dates.js'
import { addUser, Client, loginAs, reset, shutDown, userIds } from './helpers.js'

const inDays = (days: number) => toDateString(addDays(today(), days))
const product = {
  name: 'Test Churna',
  packSize: '100 g',
  sku: 'TC-100',
  category: 'Churna',
  description: '',
  mrp: '150',
  price: '120.50',
  gstRate: '5',
  hsn: '30049011',
  lowStockThreshold: '10',
  isActive: true,
}
let admin: Client
let mr: Client
let viewer: Client
let catalogue: Client
let productId: string

const receive = (over: object = {}) =>
  admin.call('POST', '/stock/batches', {
    productId,
    batchNo: 'B1',
    mfgDate: '',
    expiryDate: inDays(400),
    purchaseCost: '80',
    qty: '20',
    requestId: randomUUID(),
    ...over,
  })
const batchByNo = (batchNo: string) => db.productBatch.findFirstOrThrow({ where: { productId, batchNo } })
const listed = async (client: Client) =>
  (await client.call('GET', '/products')).body.products.find((p: any) => p.id === productId)
const adjust = async (batchNo: string, qty: number, requestId: string = randomUUID()) =>
  admin.call('POST', `/stock/batches/${(await batchByNo(batchNo)).id}/adjust`, { qty, reason: 'Correction', requestId })
const fieldsOf = (res: { body: any }) => Object.keys(res.body.error.fields ?? {}).sort()

before(async () => {
  await reset([
    ['ADMIN', []],
    ['TL', ['team.view']],
    ['MR', ['products.view']],
    ['STORE_VIEW', ['stock.view']],
    ['CATALOGUE', ['products.manage']],
  ])
  await addUser('admin', ['ADMIN'])
  await addUser('mr', ['MR'])
  await addUser('tl', ['TL'])
  await addUser('viewer', ['STORE_VIEW'])
  await addUser('catalogue', ['CATALOGUE'])
  admin = await loginAs('admin')
  mr = await loginAs('mr')
  viewer = await loginAs('viewer')
  catalogue = await loginAs('catalogue')
})
after(shutDown)

test('a product is created with exact money', async () => {
  const res = await catalogue.call('POST', '/products', product)
  assert.equal(res.status, 201)
  productId = res.body.product.id
  assert.equal(res.body.product.price, '120.50')
  assert.equal(res.body.product.mrp, '150.00')
})

test('product validation and duplicates', async () => {
  const bad = await admin.call('POST', '/products', {
    ...product,
    name: '',
    price: '-5',
    mrp: '1.999',
    gstRate: '101',
    hsn: 'abc',
    lowStockThreshold: '',
  })
  assert.equal(bad.status, 400)
  assert.deepEqual(fieldsOf(bad), ['gstRate', 'hsn', 'lowStockThreshold', 'mrp', 'name', 'price'])
  const same = await admin.call('POST', '/products', { ...product, name: 'TEST churna', packSize: '100 G' })
  assert.equal(same.status, 409)
  assert.deepEqual(fieldsOf(same), ['name', 'sku'])
  const race = () => admin.call('POST', '/products', { ...product, name: 'Race', sku: '' })
  const racing = await Promise.all([race(), race(), race()])
  assert.deepEqual(racing.map((r) => r.status).sort(), [201, 409, 409])
  assert.equal((await admin.call('POST', '/products', { ...product, packSize: '200 g', sku: '' })).status, 201)
})

test('access: MR reads products only, TL nothing, viewers cannot change, only stock managers see cost', async () => {
  assert.equal((await receive()).status, 201)
  const tl = await loginAs('tl')
  assert.equal((await tl.call('GET', '/products')).status, 403)
  assert.equal((await new Client().call('GET', '/products')).status, 401)

  const seen = await listed(mr)
  assert.equal(seen.availableQty, 20)
  assert.equal('expiredQty' in seen || 'nearestExpiry' in seen, false)
  for (const path of ['/stock/expiry', `/stock/products/${productId}`, `/stock/products/${productId}/movements`]) {
    assert.equal((await mr.call('GET', path)).status, 403, path)
    assert.equal((await catalogue.call('GET', path)).status, 403, path)
    assert.equal((await viewer.call('GET', path)).status, 200, path)
  }
  const batch = await batchByNo('B1')
  for (const client of [mr, viewer, catalogue]) {
    assert.equal((await client.call('POST', '/stock/batches', {})).status, 403)
    assert.equal((await client.call('PUT', `/stock/batches/${batch.id}`, {})).status, 403)
    assert.equal((await client.call('POST', `/stock/batches/${batch.id}/adjust`, {})).status, 403)
  }
  assert.equal((await mr.call('POST', '/products', product)).status, 403)
  assert.equal((await viewer.call('PUT', `/products/${productId}`, product)).status, 403)
  assert.equal('purchaseCost' in (await viewer.call('GET', `/stock/products/${productId}`)).body.batches[0], false)
  assert.equal((await admin.call('GET', `/stock/products/${productId}`)).body.batches[0].purchaseCost, '80.00')
})

test('inactive products are hidden from MRs but not from the office', async () => {
  assert.equal((await admin.call('PUT', `/products/${productId}`, { ...product, isActive: false })).status, 200)
  assert.equal(await listed(mr), undefined)
  assert.ok(await listed(viewer))
  await admin.call('PUT', `/products/${productId}`, product)
  assert.ok(await listed(mr))
})

test('receiving: validation, duplicate batch, repeated request', async () => {
  const bad = await receive({ batchNo: ' ', expiryDate: '2027-02-30', qty: '0' })
  assert.deepEqual(fieldsOf(bad), ['batchNo', 'expiryDate', 'qty'])
  assert.deepEqual(fieldsOf(await receive({ qty: '' })), ['qty'])
  assert.deepEqual(fieldsOf(await receive({ batchNo: 'X', mfgDate: inDays(10), expiryDate: inDays(5) })), ['expiryDate'])
  assert.deepEqual(fieldsOf(await receive({ batchNo: 'b1' })), ['batchNo'])
  assert.equal((await receive({ batchNo: 'X', productId: randomUUID() })).status, 404)

  const requestId = randomUUID()
  const send = () => receive({ batchNo: 'B2', qty: 7, requestId })
  const repeats = await Promise.all([send(), send(), send()])
  assert.deepEqual(repeats.map((r) => r.status), [201, 201, 201])
  assert.equal((await batchByNo('B2')).qtyAvailable, 7)
})

test('adjustments: reason required, never below zero, repeated request applied once', async () => {
  const b2 = await batchByNo('B2')
  const noReason = await admin.call('POST', `/stock/batches/${b2.id}/adjust`, { qty: -1, reason: '', requestId: randomUUID() })
  assert.deepEqual(fieldsOf(noReason), ['reason'])
  assert.equal((await adjust('B2', 0)).status, 400)
  assert.deepEqual(fieldsOf(await adjust('B2', -8)), ['qty'])
  const requestId = randomUUID()
  // All seven units leave once; the repeats find nothing left but are still the same request.
  const repeats = await Promise.all([1, 2, 3].map(() => adjust('B2', -7, requestId)))
  assert.deepEqual(repeats.map((r) => r.status), [200, 200, 200])
  assert.equal((await batchByNo('B2')).qtyAvailable, 0)
  assert.equal((await adjust('B1', -7, requestId)).status, 409, 'a used request cannot change another batch')
})

test('parallel adjustments cannot take more than there is', async () => {
  const results = await Promise.all(Array.from({ length: 15 }, () => adjust('B1', -3)))
  assert.equal(results.filter((r) => r.status === 200).length, 6)
  assert.equal(results.filter((r) => r.status === 409).length, 9)
  assert.equal((await batchByNo('B1')).qtyAvailable, 2)
})

test('expired stock is not available; low stock and expiry boundaries', async () => {
  await receive({ batchNo: 'EXPIRED', expiryDate: inDays(-1), qty: 50 })
  await receive({ batchNo: 'TODAY', expiryDate: inDays(0), qty: 8 })
  const atThreshold = await listed(viewer)
  assert.equal(atThreshold.availableQty, 10)
  assert.equal(atThreshold.expiredQty, 50)
  assert.equal(atThreshold.nearestExpiry, inDays(0))
  assert.equal(atThreshold.isLow, true)
  await receive({ batchNo: 'D60', expiryDate: inDays(60), qty: 1 })
  await receive({ batchNo: 'D61', expiryDate: inDays(61), qty: 1 })
  assert.equal((await listed(viewer)).isLow, false)
  const { batches } = (await viewer.call('GET', '/stock/expiry')).body
  assert.deepEqual(
    batches.map((b: any) => [b.batchNo, b.daysLeft]),
    [['EXPIRED', -1], ['TODAY', 0], ['D60', 60]],
  )
})

test('quantity always equals the history, and the database refuses negative stock', async () => {
  for (const batch of await db.productBatch.findMany({ include: { movements: true } })) {
    assert.equal(batch.movements.reduce((sum, m) => sum + m.qty, 0), batch.qtyAvailable, batch.batchNo)
  }
  await assert.rejects(db.productBatch.updateMany({ data: { qtyAvailable: -1 } }))
})

test('batch details can be corrected without touching quantity', async () => {
  const { id } = await batchByNo('D60')
  const fields = { batchNo: 'D60', mfgDate: '', expiryDate: inDays(90), purchaseCost: '' }
  assert.equal((await admin.call('PUT', `/stock/batches/${id}`, { ...fields, qtyAvailable: 999 })).status, 200)
  const changed = await batchByNo('D60')
  assert.equal(changed.qtyAvailable, 1)
  assert.equal(toDateString(changed.expiryDate), inDays(90))
  assert.deepEqual(fieldsOf(await admin.call('PUT', `/stock/batches/${id}`, { ...fields, batchNo: 'd61' })), ['batchNo'])
})

test('history is paged without gaps or repeats', async () => {
  const { id: batchId } = await batchByNo('B1')
  await db.stockMovement.createMany({
    data: Array.from({ length: 120 }, (_, i) => ({
      batchId,
      type: 'ADJUSTMENT' as const,
      qty: i % 2 ? 1 : -1,
      requestId: randomUUID(),
      createdById: userIds.admin!,
    })),
  })
  const ids: string[] = []
  let next: string | null = null
  do {
    const query: string = next ? `?before=${next}` : ''
    const { body } = await viewer.call('GET', `/stock/products/${productId}/movements${query}`)
    ids.push(...body.movements.map((m: any) => m.id))
    next = body.next
  } while (next)
  assert.equal(ids.length, await db.stockMovement.count({ where: { batch: { productId } } }))
  assert.equal(new Set(ids).size, ids.length)
})

test('price changes keep their history', async () => {
  await admin.call('PUT', `/products/${productId}`, { ...product, price: '130' })
  const log = await db.auditLog.findFirstOrThrow({ where: { action: 'product.updated' }, orderBy: { id: 'desc' } })
  const details = log.details as any
  assert.deepEqual([details.before.price, details.after.price], ['120.50', '130.00'])
})
