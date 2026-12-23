import { createHash, randomBytes } from 'node:crypto'
import type { CookieOptions, Request, Response } from 'express'
import { config, isProduction } from '../config.js'
import { db } from '../db.js'

// The __Host- prefix makes browsers refuse the cookie unless it is secure and bound to this host.
const COOKIE = isProduction ? '__Host-charak_session' : 'charak_session'
const LIFETIME_MS = config.SESSION_DAYS * 24 * 60 * 60 * 1000

const cookieOptions: CookieOptions = { httpOnly: true, sameSite: 'lax', secure: isProduction, path: '/' }
const hash = (token: string) => createHash('sha256').update(token).digest('hex')

function readToken(req: Request) {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [name, value] = part.trim().split('=')
    if (name === COOKIE && value) return value
  }
  return undefined
}

export async function createSession(res: Response, userId: string) {
  const token = randomBytes(32).toString('base64url')
  const expiresAt = new Date(Date.now() + LIFETIME_MS)
  await db.session.deleteMany({ where: { userId, expiresAt: { lt: new Date() } } })
  await db.session.create({ data: { tokenHash: hash(token), userId, expiresAt } })
  res.cookie(COOKIE, token, { ...cookieOptions, maxAge: LIFETIME_MS })
}

export async function findSession(req: Request, res: Response) {
  const token = readToken(req)
  if (!token) return null
  const session = await db.session.findUnique({
    where: { tokenHash: hash(token) },
    include: { user: { include: { roles: { include: { role: { include: { permissions: true } } } } } } },
  })
  if (!session || session.expiresAt <= new Date() || !session.user.isActive) return null

  // Extend an active session once half of its lifetime has passed.
  if (session.expiresAt.getTime() - Date.now() < LIFETIME_MS / 2) {
    const expiresAt = new Date(Date.now() + LIFETIME_MS)
    await db.session.updateMany({ where: { tokenHash: session.tokenHash }, data: { expiresAt } })
    res.cookie(COOKIE, token, { ...cookieOptions, maxAge: LIFETIME_MS })
  }
  return session
}

export async function destroySession(req: Request, res: Response) {
  const token = readToken(req)
  if (token) await db.session.deleteMany({ where: { tokenHash: hash(token) } })
  res.clearCookie(COOKIE, cookieOptions)
}
