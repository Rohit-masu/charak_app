import assert from 'node:assert/strict'
import type { AddressInfo } from 'node:net'
import { app } from '../src/app.js'
import { config } from '../src/config.js'
import { db } from '../src/db.js'
import { hashPassword } from '../src/lib/password.js'
import type { Permission } from '../src/permissions.js'

// Tests empty the database, so they refuse to run on anything that is not a test database.
const databaseName = new URL(config.DATABASE_URL).pathname.slice(1)
if (!databaseName.endsWith('_test')) {
  throw new Error(`Tests need a database whose name ends in _test, not "${databaseName}". See README.md.`)
}

export const PASSWORD = 'correct-horse-1'
const passwordHash = await hashPassword(PASSWORD)
const server = app.listen(0)
const base = () => `http://localhost:${(server.address() as AddressInfo).port}/api`

export const roleIds: Record<string, string> = {}
export const userIds: Record<string, string> = {}

export async function reset(roles: [string, Permission[]][]) {
  await db.$executeRaw`TRUNCATE users, roles, audit_logs, products, product_batches, stock_movements, site_products, site_offers, site_settings, site_media, invoice_counters RESTART IDENTITY CASCADE`
  for (const [key, permissions] of roles) {
    const role = await db.role.create({
      data: { key, name: key, permissions: { create: permissions.map((permission) => ({ permission })) } },
    })
    roleIds[key] = role.id
  }
}

export async function addUser(username: string, roles: string[], options: { mustChangePassword?: boolean } = {}) {
  const user = await db.user.create({
    data: {
      username,
      fullName: `Test ${username}`,
      passwordHash,
      mustChangePassword: options.mustChangePassword ?? false,
      roles: { create: roles.map((key) => ({ roleId: roleIds[key]! })) },
    },
  })
  userIds[username] = user.id
}

export class Client {
  cookie = ''
  async call(method: string, path: string, body?: unknown, origin: string | null = config.APP_ORIGIN) {
    const res = await fetch(base() + path, {
      method,
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(origin && { Origin: origin }),
        ...(this.cookie && { Cookie: this.cookie }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const set = res.headers.getSetCookie().at(-1)
    if (set) this.cookie = set.split(';')[0]!
    const isJson = res.headers.get('content-type')?.includes('json')
    return { status: res.status, body: (isJson ? await res.json() : await res.arrayBuffer()) as any, setCookie: set }
  }

  async upload(path: string, data: Buffer, type = 'image/jpeg') {
    const res = await fetch(base() + path, {
      method: 'POST',
      headers: { 'Content-Type': type, Origin: config.APP_ORIGIN, ...(this.cookie && { Cookie: this.cookie }) },
      body: new Uint8Array(data),
    })
    return { status: res.status, body: (await res.json()) as any }
  }
}

export async function loginAs(username: string) {
  const client = new Client()
  const res = await client.call('POST', '/auth/login', { username, password: PASSWORD })
  assert.equal(res.status, 200, `login ${username}`)
  return client
}

export async function shutDown() {
  server.close()
  server.closeAllConnections()
  await db.$disconnect()
}
