import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db.js'
import { clearAttempts, returnAttempt, takeAttempt } from '../lib/attempts.js'
import { audit } from '../lib/audit.js'
import { badRequest, tooManyAttempts, unauthorized } from '../lib/errors.js'
import { dummyHash, hashPassword, passwordSchema, verifyPassword } from '../lib/password.js'
import { createSession, destroySession } from '../lib/session.js'
import { actorOf, type Actor } from '../middleware/auth.js'

export const authRouter = Router()

const loginSchema = z.object({
  username: z.string().trim().toLowerCase().min(1, 'Enter your username.').max(100),
  password: z.string().min(1, 'Enter your password.').max(128),
})

const publicActor = ({ permissions, ...actor }: Actor) => ({ ...actor, permissions: [...permissions] })

authRouter.post('/login', async (req, res) => {
  const { username, password } = loginSchema.parse(req.body)
  const userKey = `user:${username}:${req.ip}`
  const ipKey = `ip:${req.ip}`
  // The per-address limit is wider because many phones can share one mobile network address.
  if (!takeAttempt(userKey, 8) || !takeAttempt(ipKey, 60)) throw tooManyAttempts()

  const user = await db.user.findUnique({ where: { username } })
  const matches = await verifyPassword(password, user?.passwordHash ?? dummyHash)
  if (!user || !matches) throw unauthorized('Username or password is incorrect.')

  clearAttempts(userKey)
  returnAttempt(ipKey)
  if (!user.isActive) throw unauthorized('This account is deactivated. Please contact Admin.')

  await destroySession(req, res)
  await createSession(res, user.id)
  res.json({ ok: true })
})

authRouter.post('/logout', async (req, res) => {
  await destroySession(req, res)
  res.json({ ok: true })
})

authRouter.get('/me', (req, res) => {
  res.json({ user: req.actor ? publicActor(req.actor) : null })
})

const changeSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password.').max(128),
  newPassword: passwordSchema,
})

authRouter.post('/change-password', async (req, res) => {
  const actor = actorOf(req)
  const { currentPassword, newPassword } = changeSchema.parse(req.body)
  const key = `change:${actor.id}`
  if (!takeAttempt(key, 8)) throw tooManyAttempts()

  const user = await db.user.findUniqueOrThrow({ where: { id: actor.id } })
  if (!(await verifyPassword(currentPassword, user.passwordHash))) {
    throw badRequest('Please check the highlighted fields.', { currentPassword: 'Current password is incorrect.' })
  }
  if (currentPassword === newPassword) {
    throw badRequest('Please check the highlighted fields.', { newPassword: 'Choose a different password.' })
  }
  const passwordHash = await hashPassword(newPassword)
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: actor.id }, data: { passwordHash, mustChangePassword: false } })
    // Signs out every other device.
    await tx.session.deleteMany({ where: { userId: actor.id } })
    await audit(tx, actor.id, 'user.password_changed', actor.id)
  })
  clearAttempts(key)
  await createSession(res, actor.id)
  res.json({ ok: true })
})
