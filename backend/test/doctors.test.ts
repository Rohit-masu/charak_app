import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, before, test } from 'node:test'
import { db } from '../src/db.js'
import { addDays, today, toDateString } from '../src/lib/dates.js'
import { PHOTO_KINDS, removeUnusedPhotos } from '../src/lib/photos.js'
import { addUser, Client, loginAs, reset, roleIds, shutDown, userIds } from './helpers.js'

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(500, 7)])
const CLINIC = { lat: 28.6139, lng: 77.209 }
const inDays = (days: number) => toDateString(addDays(today(), days))
const fieldsOf = (res: { body: any }) => Object.keys(res.body.error?.fields ?? {}).sort()

let admin: Client
let mr1: Client
let mr2: Client
let tl1: Client
let tl2: Client
let delivery: Client
let doctorId: string

const details = (over: object = {}) => ({
  name: 'Dr Test', clinicName: 'Test Clinic', speciality: '', phone: '98765 43210', whatsapp: '', email: '',
  address: '', area: 'Karol Bagh', city: 'Delhi', pincode: '110005', location: CLINIC, ...over,
})
async function photo(client: Client) {
  const res = await client.upload('/photos', JPEG)
  assert.equal(res.status, 201)
  return res.body.id as string
}
const fourPhotos = async (client: Client) =>
  Object.fromEntries(await Promise.all(PHOTO_KINDS.map(async (kind) => [kind, await photo(client)])))
async function addDoctor(client: Client, over: object = {}) {
  const res = await client.call('POST', '/doctors', {
    ...details(), consent: true, photos: await fourPhotos(client), requestId: randomUUID(), ...over,
  })
  assert.equal(res.status, 201, JSON.stringify(res.body))
  return res.body.id as string
}
const get = async (client: Client, id = doctorId) => client.call('GET', `/doctors/${id}`)
const version = async (id = doctorId) => (await db.doctor.findUniqueOrThrow({ where: { id } })).version
const edit = async (client: Client, over: object = {}, id = doctorId) =>
  client.call('PUT', `/doctors/${id}`, { ...details(), photos: {}, version: await version(id), ...over })
const decide = async (client: Client, body: object, id = doctorId) =>
  client.call('POST', `/doctors/${id}/decision`, { version: await version(id), ...body })
const ids = async (client: Client, query = '') =>
  (await client.call('GET', `/doctors${query}`)).body.doctors.map((d: any) => d.id) as string[]
const checkIn = (client: Client, over: object = {}) =>
  client.call('POST', '/visits', {
    doctorId, location: { ...CLINIC, accuracyM: 12.4 }, outcome: 'MET', notes: '', nextVisitDate: '', requestId: randomUUID(), ...over,
  })

before(async () => {
  await reset([
    ['ADMIN', []],
    ['TL', ['team.view', 'doctors.team', 'visits.team']],
    ['MR', ['dashboard.view', 'products.view', 'doctors.own', 'visits.own']],
    ['DELIVERY', ['dashboard.view']],
  ])
  await addUser('admin', ['ADMIN'])
  await addUser('mr1', ['MR'])
  await addUser('mr2', ['MR'])
  await addUser('tl1', ['TL'])
  await addUser('tl2', ['TL'])
  await addUser('delivery', ['DELIVERY'])
  admin = await loginAs('admin')
  mr1 = await loginAs('mr1')
  mr2 = await loginAs('mr2')
  tl1 = await loginAs('tl1')
  tl2 = await loginAs('tl2')
  delivery = await loginAs('delivery')
  await admin.call('PUT', `/teams/${userIds.tl1}`, { memberIds: [userIds.mr1] })
  await admin.call('PUT', `/teams/${userIds.tl2}`, { memberIds: [userIds.mr2] })
})
after(shutDown)

test('photos: only real JPEG files of limited size, only by permitted users', async () => {
  assert.equal((await mr1.upload('/photos', Buffer.from('<html>'.repeat(50)))).status, 400)
  assert.equal((await mr1.upload('/photos', JPEG, 'image/svg+xml')).status, 400)
  assert.equal((await mr1.upload('/photos', Buffer.concat([JPEG, Buffer.alloc(1024 * 1024)]))).status, 413)
  assert.equal((await delivery.upload('/photos', JPEG)).status, 403)
  assert.equal((await new Client().upload('/photos', JPEG)).status, 401)
  const id = await photo(mr1)
  assert.equal((await mr1.call('GET', `/photos/${id}`)).status, 200)
  for (const other of [mr2, tl1, admin]) assert.equal((await other.call('GET', `/photos/${id}`)).status, 404)
  assert.equal((await mr1.call('GET', '/photos/..%2f..%2f.env')).status, 404)
})

test('adding a doctor needs all 4 photos, consent and valid details', async () => {
  const photos = await fourPhotos(mr1)
  const send = (over: object) => mr1.call('POST', '/doctors', { ...details(), consent: true, photos, requestId: randomUUID(), ...over })
  assert.deepEqual(fieldsOf(await send({ photos: { ...photos, OTHER: undefined } })), ['photos.OTHER'])
  assert.deepEqual(fieldsOf(await send({ consent: false })), ['consent'])
  assert.deepEqual(
    fieldsOf(await send({ name: '', phone: '123', whatsapp: '1', email: 'x', pincode: '012345', city: '' })),
    ['city', 'email', 'name', 'phone', 'pincode', 'whatsapp'],
  )
  assert.deepEqual(fieldsOf(await send({ photos: { ...photos, OTHER: photos.CLINIC } })), ['photos.OTHER'], 'same photo twice')
  const foreign = await photo(mr2)
  assert.deepEqual(fieldsOf(await send({ photos: { ...photos, OTHER: foreign } })), ['photos.OTHER'], "someone else's photo")
  assert.equal(await db.doctor.count(), 0, 'nothing was half saved')
  assert.equal(await db.photo.count({ where: { doctorId: { not: null } } }), 0)
  for (const client of [tl1, delivery]) assert.equal((await client.call('POST', '/doctors', {})).status, 403)
})

test('field messages are written for people', async () => {
  const res = await mr1.call('POST', '/doctors', {
    ...details({ name: '', clinicName: '', phone: 'x', whatsapp: 'x', email: 'x', pincode: '12', city: '' }),
    consent: false, photos: {}, requestId: randomUUID(),
  })
  const messages = Object.values(res.body.error.fields as Record<string, string>)
  assert.equal(messages.length, 12)
  for (const message of messages) assert.doesNotMatch(message, /invalid|expected|pattern|received/i)
})

test('a repeated request adds one doctor', async () => {
  const body = { ...details(), consent: true, photos: await fourPhotos(mr1), requestId: randomUUID() }
  const results = await Promise.all([1, 2, 3].map(() => mr1.call('POST', '/doctors', body)))
  assert.deepEqual(results.map((r) => r.status), [201, 201, 201])
  assert.equal(new Set(results.map((r) => r.body.id)).size, 1)
  assert.equal(await db.doctor.count(), 1)
  doctorId = results[0]!.body.id
})

test('before approval only the MR and Admin see the doctor and photos', async () => {
  const photoId = (await get(mr1)).body.doctor.photos[0].id
  for (const client of [mr2, tl1, tl2]) {
    assert.equal((await get(client)).status, 404)
    assert.deepEqual(await ids(client), [])
    assert.equal((await client.call('GET', `/photos/${photoId}`)).status, 404)
    assert.equal((await edit(client)).status, 404)
  }
  assert.equal((await delivery.call('GET', '/doctors')).status, 403)
  assert.equal((await delivery.call('GET', `/photos/${photoId}`)).status, 403)
  for (const client of [mr1, admin]) {
    assert.deepEqual(await ids(client), [doctorId])
    assert.equal((await client.call('GET', `/photos/${photoId}`)).status, 200)
  }
  assert.equal((await checkIn(mr1)).status, 409, 'no visits before approval')
})

test('only Admin decides; a rejected doctor is corrected and goes back to Admin', async () => {
  for (const client of [mr1, tl1]) assert.equal((await decide(client, { decision: 'APPROVED' })).status, 403)
  assert.deepEqual(fieldsOf(await decide(admin, { decision: 'REJECTED', reason: '' })), ['reason'])
  assert.equal((await decide(admin, { decision: 'REJECTED', reason: 'Photo is blurred' })).status, 200)
  assert.equal((await get(mr1)).body.doctor.rejectionReason, 'Photo is blurred')
  assert.equal((await decide(admin, { decision: 'APPROVED' })).status, 409)
  assert.equal((await get(tl1)).status, 404)

  assert.equal((await edit(mr1, { name: 'Dr Fixed', photos: { CLINIC: await photo(mr1) } })).status, 200)
  const { doctor } = (await get(mr1)).body
  assert.deepEqual([doctor.status, doctor.rejectionReason, doctor.name, doctor.photos.length], ['PENDING', null, 'Dr Fixed', 4])
})

test('Admin cannot approve something that changed after they opened it', async () => {
  const seen = await version()
  await edit(mr1, { name: 'Dr Changed' })
  const res = await admin.call('POST', `/doctors/${doctorId}/decision`, { decision: 'APPROVED', version: seen })
  assert.equal(res.status, 409)
  assert.equal((await get(admin)).body.doctor.status, 'PENDING')
  assert.equal((await decide(admin, { decision: 'APPROVED' })).status, 200)
})

test('after approval: own TL views and edits at once; MR and other TL cannot edit', async () => {
  assert.deepEqual((await get(tl1)).body.can, { edit: true, decide: false, reassign: false, checkIn: false })
  assert.deepEqual((await get(mr1)).body.can, { edit: false, decide: false, reassign: false, checkIn: true })
  assert.equal((await edit(tl1, { area: 'Rohini' })).status, 200)
  const { doctor } = (await get(mr1)).body
  assert.deepEqual([doctor.area, doctor.status], ['Rohini', 'APPROVED'])
  assert.equal((await edit(mr1)).status, 403)
  for (const client of [tl2, mr2]) {
    assert.equal((await get(client)).status, 404)
    assert.equal((await edit(client)).status, 404)
  }
  assert.equal((await edit(tl1, { status: 'REJECTED', assignedMrId: userIds.mr2 })).status, 200)
  assert.equal((await get(mr1)).body.doctor.assignedMr.id, userIds.mr1, 'extra fields are ignored')
  const log = await db.auditLog.findFirstOrThrow({ where: { action: 'doctor.updated', actorId: userIds.tl1 } })
  assert.equal((log.details as any).after.area, 'Rohini')
})

test('two people saving the same doctor: the second is told, not overwritten', async () => {
  const seen = await version()
  const results = await Promise.all([
    tl1.call('PUT', `/doctors/${doctorId}`, { ...details({ area: 'A1' }), photos: {}, version: seen }),
    admin.call('PUT', `/doctors/${doctorId}`, { ...details({ area: 'A2' }), photos: {}, version: seen }),
  ])
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409])
})

test('check-in: location required, distance flagged, not for other MRs, repeated once', async () => {
  assert.deepEqual(fieldsOf(await checkIn(mr1, { location: null })), ['location'])
  assert.deepEqual(fieldsOf(await checkIn(mr1, { outcome: 'X' })), ['outcome'])
  assert.deepEqual(fieldsOf(await checkIn(mr1, { nextVisitDate: inDays(-1) })), ['nextVisitDate'])
  assert.equal((await checkIn(mr2)).status, 404)
  for (const client of [tl1, admin, delivery]) {
    const expected = client === admin ? 404 : 403
    assert.equal((await checkIn(client)).status, expected)
  }
  const requestId = randomUUID()
  const near = { ...CLINIC, accuracyM: 10 }
  const repeats = await Promise.all([1, 2, 3].map(() => checkIn(mr1, { location: near, requestId })))
  assert.deepEqual(repeats.map((r) => r.status), [201, 201, 201])
  assert.equal(await db.visit.count(), 1)
  await checkIn(mr1, { location: { lat: CLINIC.lat + 0.01, lng: CLINIC.lng, accuracyM: 10 }, notes: 'far away', nextVisitDate: inDays(0) })

  const { visits } = (await admin.call('GET', '/visits')).body
  assert.deepEqual(visits.map((v: any) => [v.isFar, v.distanceM]), [[true, 1112], [false, 0]])
  assert.equal('isFar' in (await mr1.call('GET', '/visits')).body.visits[0], false)
})

test('visits: MR sees own, TL sees own team, nobody can change them', async () => {
  const total = async (client: Client, query = '') => (await client.call('GET', `/visits${query}`)).body.total
  assert.deepEqual([await total(mr1), await total(mr2), await total(tl1), await total(tl2), await total(admin)], [2, 0, 2, 0, 2])
  assert.equal((await delivery.call('GET', '/visits')).status, 403)
  assert.equal(await total(mr2, `?mrId=${userIds.mr1}`), 0, 'a filter cannot widen access')
  assert.equal(await total(tl1, `?from=${inDays(0)}&to=${inDays(0)}`), 2)
  assert.equal(await total(tl1, `?from=${inDays(1)}`), 0)
  const visit = await db.visit.findFirstOrThrow()
  for (const method of ['PUT', 'DELETE', 'PATCH']) {
    assert.equal((await tl1.call(method, `/visits/${visit.id}`, {})).status, 404)
  }
})

test('dates follow the Indian day', async () => {
  const visit = await db.visit.findFirstOrThrow()
  // 23:30 UTC on 1 March is 05:00 on 2 March in India.
  await db.visit.update({ where: { id: visit.id }, data: { checkinAt: new Date('2026-03-01T23:30:00Z') } })
  const on = async (day: string) => (await admin.call('GET', `/visits?from=${day}&to=${day}`)).body.total
  assert.deepEqual([await on('2026-03-01'), await on('2026-03-02')], [0, 1])
})

test('reassigning moves access; past visits stay with the MR who made them', async () => {
  const move = async (client: Client, mrId: string) => client.call('PUT', `/doctors/${doctorId}/mr`, { mrId, version: await version() })
  assert.equal((await move(tl1, userIds.mr2!)).status, 403)
  assert.deepEqual(fieldsOf(await move(admin, userIds.tl1!)), ['mrId'])
  assert.equal((await move(admin, userIds.mr2!)).status, 200)
  assert.deepEqual([await ids(mr1), await ids(mr2), await ids(tl1), await ids(tl2)], [[], [doctorId], [], [doctorId]])
  assert.equal((await checkIn(mr1)).status, 404)
  const mine = (await mr1.call('GET', '/visits')).body.visits
  assert.deepEqual([mine.length, mine[0].doctor.canOpen], [2, false])
  assert.equal((await mr2.call('GET', '/visits')).body.total, 0)
  await move(admin, userIds.mr1!)
})

test('leaving the team ends the Team Leader access at once', async () => {
  await admin.call('PUT', `/teams/${userIds.tl1}`, { memberIds: [] })
  assert.equal((await get(tl1)).status, 404)
  assert.equal((await edit(tl1)).status, 404)
  assert.equal((await tl1.call('GET', '/visits')).body.total, 0)
  await admin.call('PUT', `/teams/${userIds.tl1}`, { memberIds: [userIds.mr1] })
})

test('filters list only permitted MRs', async () => {
  const names = async (client: Client) => (await client.call('GET', '/doctors/mrs')).body.mrs.map((m: any) => m.id)
  assert.deepEqual(await names(tl1), [userIds.mr1])
  assert.equal((await names(admin)).length, 2)
  assert.equal((await mr1.call('GET', '/doctors/mrs')).status, 403)
})

test('search, status filter and pages', async () => {
  const base = { clinicName: 'C', phone: '9876543210', city: 'Agra', createdById: userIds.mr1!, assignedMrId: userIds.mr1!, consentAt: new Date() }
  await db.doctor.createMany({ data: Array.from({ length: 65 }, (_, i) => ({ ...base, name: `Bulk ${i}`, requestId: randomUUID() })) })
  const seen = new Set<string>()
  for (const page of [1, 2, 3]) for (const id of await ids(mr1, `?search=bulk&page=${page}`)) seen.add(id)
  assert.equal(seen.size, 65)
  assert.equal((await mr1.call('GET', '/doctors?status=APPROVED')).body.total, 1)
  assert.equal((await mr1.call('GET', '/doctors?search=%25')).body.total, 0, 'a percent sign is plain text')
  assert.equal((await mr2.call('GET', '/doctors?search=bulk')).body.total, 0)
})

test('replaced and abandoned photos are removed; photos in use are kept', async () => {
  const used = (await db.photo.findMany({ where: { doctorId } })).map((p) => p.id)
  const abandoned = await photo(mr1)
  await removeUnusedPhotos()
  assert.ok(await db.photo.findUnique({ where: { id: abandoned } }), 'recent uploads are kept')
  await removeUnusedPhotos(Date.now() + 25 * 60 * 60 * 1000)
  assert.equal(await db.photo.count({ where: { doctorId: null } }), 0)
  // The bytes are in the database, so photos in use still open.
  assert.equal(await db.photo.count({ where: { id: { in: used }, data: { not: null } } }), used.length)
  assert.equal((await mr1.call('GET', `/photos/${used[0]}`)).status, 200)
})

test('one account cannot fill the disk', async () => {
  const results = []
  for (let i = 0; i < 41; i++) results.push((await mr2.upload('/photos', JPEG)).status)
  assert.deepEqual([results.filter((s) => s === 201).length, results.at(-1)], [40, 429])
})

test('the dashboard permission is not given to Team Leaders', async () => {
  const me = async (client: Client) => (await client.call('GET', '/auth/me')).body.user.permissions as string[]
  assert.equal((await me(tl1)).includes('dashboard.view'), false)
  assert.ok((await me(mr1)).includes('dashboard.view'))
  assert.ok(roleIds.TL)
})
