import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { db } from '../src/db.js'
import { addUser, Client, loginAs, PASSWORD, reset, roleIds, shutDown, userIds } from './helpers.js'

before(async () => {
  await reset([
    ['ADMIN', []],
    ['TL', ['team.view']],
    ['MR', []],
    ['DELIVERY', []],
    ['HR', ['employees.manage', 'roles.manage', 'teams.manage']],
  ])
  await addUser('admin', ['ADMIN'])
  await addUser('admin2', ['ADMIN'])
  await addUser('hr', ['HR'])
  await addUser('tl1', ['TL'])
  await addUser('tl2', ['TL'])
  await addUser('mr1', ['MR'])
  await addUser('mr2', ['MR'])
  await addUser('delivery', ['DELIVERY'])
  await addUser('newcomer', ['ADMIN'], { mustChangePassword: true })
})

after(shutDown)

test('nothing is readable without login', async () => {
  const client = new Client()
  for (const path of ['/employees', '/roles', '/teams', '/teams/mine']) {
    assert.equal((await client.call('GET', path)).status, 401, path)
  }
  assert.deepEqual((await client.call('GET', '/auth/me')).body, { user: null })
})

test('login cookie is protected, and logout ends the session on the server', async () => {
  const client = new Client()
  const res = await client.call('POST', '/auth/login', { username: ' ADMIN ', password: PASSWORD })
  assert.equal(res.status, 200)
  assert.match(res.setCookie!, /HttpOnly/)
  assert.match(res.setCookie!, /SameSite=Lax/)
  const token = client.cookie
  await client.call('POST', '/auth/logout', {})
  client.cookie = token
  assert.equal((await client.call('GET', '/employees')).status, 401)
})

test('the stored session cannot be used as a cookie', async () => {
  await loginAs('admin')
  const session = await db.session.findFirstOrThrow({ where: { userId: userIds.admin } })
  const client = new Client()
  client.cookie = `charak_session=${session.tokenHash}`
  assert.equal((await client.call('GET', '/employees')).status, 401)
})

test('expired sessions are rejected', async () => {
  const client = await loginAs('mr2')
  await db.session.updateMany({ where: { userId: userIds.mr2 }, data: { expiresAt: new Date(Date.now() - 1000) } })
  assert.deepEqual((await client.call('GET', '/auth/me')).body, { user: null })
})

test('changes from another website are rejected', async () => {
  const admin = await loginAs('admin')
  for (const origin of ['https://evil.example', null]) {
    const res = await admin.call('PUT', `/employees/${userIds.mr2}/status`, { isActive: false }, origin)
    assert.equal(res.status, 403)
  }
})

test('TL, MR and Delivery Boy cannot reach employee, role or team administration', async () => {
  for (const username of ['tl1', 'mr1', 'delivery']) {
    const client = await loginAs(username)
    for (const path of ['/employees', '/roles', '/teams']) {
      assert.equal((await client.call('GET', path)).status, 403, `${username} ${path}`)
    }
    const create = await client.call('POST', '/employees', {})
    assert.equal(create.status, 403)
    const grant = await client.call('PUT', `/roles/${roleIds.MR}/permissions`, { permissions: ['roles.manage'] })
    assert.equal(grant.status, 403)
  }
})

test('a Team Leader sees only the employees Admin assigned', async () => {
  const admin = await loginAs('admin')
  const tl1 = await loginAs('tl1')
  const tl2 = await loginAs('tl2')
  const mr1 = await loginAs('mr1')
  assert.equal((await admin.call('PUT', `/teams/${userIds.tl1}`, { memberIds: [userIds.mr1] })).status, 200)
  const mine = await tl1.call('GET', '/teams/mine')
  assert.deepEqual(mine.body.members.map((m: any) => m.id), [userIds.mr1])
  assert.equal(mine.body.members[0].passwordHash, undefined)
  assert.deepEqual((await tl2.call('GET', '/teams/mine')).body.members, [])
  assert.equal((await mr1.call('GET', '/teams/mine')).status, 403)

  await admin.call('PUT', `/teams/${userIds.tl1}`, { memberIds: [] })
  assert.deepEqual((await tl1.call('GET', '/teams/mine')).body.members, [])
})

test('team rules: no self, no Admin, only Team Leaders lead', async () => {
  const admin = await loginAs('admin')
  for (const [leader, member, status] of [['tl1', 'tl1', 400], ['tl1', 'admin2', 400], ['mr1', 'mr2', 404]] as const) {
    const res = await admin.call('PUT', `/teams/${userIds[leader]}`, { memberIds: [userIds[member]] })
    assert.equal(res.status, status)
  }
})

test('losing the Team Leader role removes access to the team', async () => {
  const admin = await loginAs('admin')
  await admin.call('PUT', `/teams/${userIds.tl2}`, { memberIds: [userIds.mr2] })
  const edit = (key: string) =>
    admin.call('PUT', `/employees/${userIds.tl2}`, { fullName: 'Test tl2', phone: '', roleIds: [roleIds[key]] })
  assert.equal((await edit('MR')).status, 200)
  assert.equal(await db.teamAssignment.count({ where: { leaderId: userIds.tl2 } }), 0)
  assert.equal((await edit('TL')).status, 200)
})

test('permission changes apply immediately to open sessions', async () => {
  const admin = await loginAs('admin')
  const mr = await loginAs('mr1')
  const set = (permissions: string[]) => admin.call('PUT', `/roles/${roleIds.MR}/permissions`, { permissions })
  assert.equal((await set(['employees.view'])).status, 200)
  assert.equal((await mr.call('GET', '/employees')).status, 200)
  assert.equal((await mr.call('POST', '/employees', {})).status, 403)
  assert.equal((await set([])).status, 200)
  assert.equal((await mr.call('GET', '/employees')).status, 403)
  assert.equal((await set(['made.up'])).status, 400)
})

test('a non-Admin manager cannot gain or give more access than they hold', async () => {
  const hr = await loginAs('hr')
  const newUser = { fullName: 'New Person', phone: '', username: 'newperson', password: PASSWORD }
  assert.equal((await hr.call('POST', '/employees', { ...newUser, roleIds: [roleIds.ADMIN] })).status, 403)
  assert.equal((await hr.call('POST', '/employees', { ...newUser, roleIds: [roleIds.TL] })).status, 403)
  assert.equal((await hr.call('POST', `/employees/${userIds.admin}/reset-password`, { password: PASSWORD })).status, 403)
  assert.equal((await hr.call('PUT', `/employees/${userIds.admin}/status`, { isActive: false })).status, 403)
  assert.equal(
    (await hr.call('PUT', `/employees/${userIds.hr}`, { fullName: 'HR', phone: '', roleIds: [roleIds.HR, roleIds.MR] })).status,
    403,
  )
  assert.equal((await hr.call('PUT', `/roles/${roleIds.HR}/permissions`, { permissions: ['roles.manage'] })).status, 403)
  assert.equal((await hr.call('PUT', `/roles/${roleIds.MR}/permissions`, { permissions: ['roles.view'] })).status, 403)
  assert.equal((await hr.call('PUT', `/roles/${roleIds.ADMIN}/permissions`, { permissions: [] })).status, 400)
  assert.equal((await hr.call('POST', '/employees', { ...newUser, roleIds: [roleIds.MR] })).status, 201)
})

test('employee validation, duplicate usernames and unknown ids', async () => {
  const admin = await loginAs('admin')
  const bad = await admin.call('POST', '/employees', { fullName: 'A', phone: '12345', username: 'x', password: 'short', roleIds: [] })
  assert.equal(bad.status, 400)
  assert.deepEqual(Object.keys(bad.body.error.fields).sort(), ['fullName', 'password', 'phone', 'roleIds', 'username'])
  const duplicate = await admin.call('POST', '/employees', {
    fullName: 'Copy', phone: '98765 43210', username: 'MR1', password: PASSWORD, roleIds: [roleIds.MR],
  })
  assert.equal(duplicate.status, 409)
  assert.ok(duplicate.body.error.fields.username)
  assert.equal((await admin.call('PUT', '/employees/not-an-id/status', { isActive: true })).status, 404)
  assert.equal((await admin.call('PUT', '/employees/00000000-0000-4000-8000-000000000000/status', { isActive: true })).status, 404)
})

test('deactivation signs the employee out and blocks login', async () => {
  const admin = await loginAs('admin')
  const delivery = await loginAs('delivery')
  assert.equal((await admin.call('PUT', `/employees/${userIds.delivery}/status`, { isActive: false })).status, 200)
  assert.deepEqual((await delivery.call('GET', '/auth/me')).body, { user: null })
  const retry = await new Client().call('POST', '/auth/login', { username: 'delivery', password: PASSWORD })
  assert.equal(retry.status, 401)
})

test('a reset password must be changed before anything else', async () => {
  const admin = await loginAs('admin')
  const temporary = 'temporary-pass-1'
  const oldSession = await loginAs('newcomer')
  assert.equal((await admin.call('POST', `/employees/${userIds.newcomer}/reset-password`, { password: temporary })).status, 200)
  assert.deepEqual((await oldSession.call('GET', '/auth/me')).body, { user: null })

  const client = new Client()
  await client.call('POST', '/auth/login', { username: 'newcomer', password: temporary })
  const blocked = await client.call('GET', '/employees')
  assert.equal(blocked.body.error.code, 'PASSWORD_CHANGE_REQUIRED')
  const change = (currentPassword: string, newPassword: string) =>
    client.call('POST', '/auth/change-password', { currentPassword, newPassword })
  assert.equal((await change('wrong', 'another-pass-1')).status, 400)
  assert.equal((await change(temporary, temporary)).status, 400)
  assert.equal((await change(temporary, 'another-pass-1')).status, 200)
  assert.equal((await client.call('GET', '/employees')).status, 200)
})

test('two Admins deactivating each other at once leaves one active', async () => {
  await db.user.update({ where: { id: userIds.newcomer }, data: { isActive: false } })
  for (let round = 0; round < 5; round++) {
    const [a, b] = await Promise.all([loginAs('admin'), loginAs('admin2')])
    const results = await Promise.all([
      a.call('PUT', `/employees/${userIds.admin2}/status`, { isActive: false }),
      b.call('PUT', `/employees/${userIds.admin}/status`, { isActive: false }),
    ])
    const active = await db.user.count({ where: { isActive: true, roles: { some: { role: { key: 'ADMIN' } } } } })
    assert.equal(active, 1, JSON.stringify(results.map((r) => r.status)))
    await db.user.updateMany({ where: { username: { in: ['admin', 'admin2'] } }, data: { isActive: true } })
  }
})

test('history is kept and never contains passwords', async () => {
  const logs = await db.auditLog.findMany()
  assert.ok(logs.some((l) => l.action === 'employee.created'))
  assert.ok(logs.some((l) => l.action === 'role.permissions_changed'))
  const text = JSON.stringify(logs.map((l) => l.details))
  assert.doesNotMatch(text, /scrypt|temporary-pass|correct-horse/)
})

// Last, because it uses up the attempts for this username.
test('password guessing is limited, also in parallel', async () => {
  const guess = () => new Client().call('POST', '/auth/login', { username: 'mr2', password: 'wrong-guess' })
  const results = await Promise.all(Array.from({ length: 12 }, guess))
  assert.equal(results.filter((r) => r.status === 401).length, 8)
  assert.equal(results.filter((r) => r.status === 429).length, 4)
  const correct = await new Client().call('POST', '/auth/login', { username: 'mr2', password: PASSWORD })
  assert.equal(correct.status, 429)
})
