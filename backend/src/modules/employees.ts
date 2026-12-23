import { Router } from 'express'
import { z } from 'zod'
import { db, type Tx } from '../db.js'
import { audit } from '../lib/audit.js'
import { badRequest, conflict, forbidden, notFound } from '../lib/errors.js'
import { hashPassword, passwordSchema } from '../lib/password.js'
import { actorOf, requireAny, type Actor } from '../middleware/auth.js'
import { ADMIN_ROLE, TL_ROLE } from '../permissions.js'
import { Prisma } from '../generated/prisma/client.js'

export const employeesRouter = Router()

const profileFields = {
  fullName: z.string().trim().min(2, 'Enter the full name.').max(100),
  phone: z
    .string()
    .transform((value) => value.replace(/[\s-]/g, ''))
    .refine((value) => value === '' || /^[6-9]\d{9}$/.test(value), 'Enter a valid 10-digit mobile number.')
    .transform((value) => value || null),
  roleIds: z
    .array(z.uuid())
    .min(1, 'Choose at least one role.')
    .transform((list) => [...new Set(list)]),
}
const createSchema = z.object({
  ...profileFields,
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9][a-z0-9._-]{2,29}$/, 'Use 3 to 30 letters, numbers, dots, dashes or underscores.'),
  password: passwordSchema,
})
const updateSchema = z.object(profileFields)

const summarySelect = {
  id: true,
  username: true,
  fullName: true,
  phone: true,
  isActive: true,
  roles: { select: { role: { select: { id: true, key: true, name: true } } } },
} satisfies Prisma.UserSelect

const toSummary = (user: Prisma.UserGetPayload<{ select: typeof summarySelect }>) => ({
  ...user,
  roles: user.roles.map(({ role }) => role),
})

const parseId = (value: unknown) => {
  const id = z.uuid().safeParse(value)
  if (!id.success) throw notFound('Employee not found.')
  return id.data
}

/** Nobody can hand out, or act on, more access than they hold. Only Admin can act on Admin. */
async function assertWithinAccess(tx: Tx, actor: Actor, roleIds: string[]) {
  const roles = await tx.role.findMany({ where: { id: { in: roleIds } }, include: { permissions: true } })
  if (roles.length !== roleIds.length) {
    throw badRequest('Please check the highlighted fields.', { roleIds: 'Unknown role.' })
  }
  const held: Set<string> = actor.permissions
  if (
    !actor.isAdmin &&
    roles.some((r) => r.key === ADMIN_ROLE || r.permissions.some((p) => !held.has(p.permission)))
  ) {
    throw forbidden('You cannot manage an employee or role with more access than your own.')
  }
  return roles
}

/** Locks the employee, so checks and changes cannot be interleaved with another edit. */
async function loadManageable(tx: Tx, actor: Actor, id: string) {
  // Edits queue on the Admin role row, so two Admins cannot remove each other at the same moment.
  await tx.$queryRaw`SELECT id FROM roles WHERE key = ${ADMIN_ROLE} FOR UPDATE`
  await tx.$queryRaw`SELECT id FROM users WHERE id = ${id}::uuid FOR UPDATE`
  const user = await tx.user.findUnique({ where: { id }, include: { roles: { include: { role: true } } } })
  if (!user) throw notFound('Employee not found.')
  await assertWithinAccess(tx, actor, user.roles.map((r) => r.roleId))
  return user
}

async function assertAdminRemains(tx: Tx) {
  const admins = await tx.user.count({ where: { isActive: true, roles: { some: { role: { key: ADMIN_ROLE } } } } })
  if (admins === 0) throw conflict('At least one active Admin is required.')
}

employeesRouter.get('/', requireAny('employees.view', 'employees.manage', 'teams.manage'), async (_req, res) => {
  const users = await db.user.findMany({ select: summarySelect, orderBy: [{ isActive: 'desc' }, { fullName: 'asc' }] })
  res.json({ employees: users.map(toSummary) })
})

employeesRouter.post('/', requireAny('employees.manage'), async (req, res) => {
  const actor = actorOf(req)
  const { roleIds, password, ...profile } = createSchema.parse(req.body)
  const passwordHash = await hashPassword(password)
  try {
    const user = await db.$transaction(async (tx) => {
      await assertWithinAccess(tx, actor, roleIds)
      const created = await tx.user.create({
        data: { ...profile, passwordHash, roles: { create: roleIds.map((roleId) => ({ roleId })) } },
        select: summarySelect,
      })
      await audit(tx, actor.id, 'employee.created', created.id, {
        username: created.username,
        roles: created.roles.map((r) => r.role.key),
      })
      return created
    })
    res.status(201).json({ employee: toSummary(user) })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw conflict('Please check the highlighted fields.', { username: 'This username is already used.' })
    }
    throw error
  }
})

employeesRouter.put('/:id', requireAny('employees.manage'), async (req, res) => {
  const actor = actorOf(req)
  const id = parseId(req.params.id)
  const { roleIds, ...profile } = updateSchema.parse(req.body)

  await db.$transaction(async (tx) => {
    const user = await loadManageable(tx, actor, id)
    const roles = await assertWithinAccess(tx, actor, roleIds)
    const before = user.roles.map((r) => r.roleId).sort()
    const rolesChanged = before.join() !== [...roleIds].sort().join()
    if (rolesChanged && id === actor.id) throw forbidden('You cannot change your own roles.')

    await tx.user.update({ where: { id }, data: profile })
    if (rolesChanged) {
      await tx.userRole.deleteMany({ where: { userId: id } })
      await tx.userRole.createMany({ data: roleIds.map((roleId) => ({ userId: id, roleId })) })
      // Someone who is no longer a Team Leader must not keep access to a team.
      if (!roles.some((r) => r.key === TL_ROLE)) await tx.teamAssignment.deleteMany({ where: { leaderId: id } })
      await assertAdminRemains(tx)
    }
    await audit(tx, actor.id, 'employee.updated', id, {
      before: { fullName: user.fullName, phone: user.phone, roles: user.roles.map((r) => r.role.key).sort() },
      after: { ...profile, roles: roles.map((r) => r.key).sort() },
    })
  })
  res.json({ ok: true })
})

employeesRouter.put('/:id/status', requireAny('employees.manage'), async (req, res) => {
  const actor = actorOf(req)
  const id = parseId(req.params.id)
  const { isActive } = z.object({ isActive: z.boolean() }).parse(req.body)
  if (id === actor.id) throw forbidden('You cannot change the status of your own account.')

  await db.$transaction(async (tx) => {
    const user = await loadManageable(tx, actor, id)
    if (user.isActive === isActive) return
    await tx.user.update({ where: { id }, data: { isActive } })
    if (!isActive) {
      await tx.session.deleteMany({ where: { userId: id } })
      await assertAdminRemains(tx)
    }
    await audit(tx, actor.id, isActive ? 'employee.activated' : 'employee.deactivated', id)
  })
  res.json({ ok: true })
})

employeesRouter.post('/:id/reset-password', requireAny('employees.manage'), async (req, res) => {
  const actor = actorOf(req)
  const id = parseId(req.params.id)
  const { password } = z.object({ password: passwordSchema }).parse(req.body)
  if (id === actor.id) throw forbidden('Use "Change password" for your own account.')
  const passwordHash = await hashPassword(password)

  await db.$transaction(async (tx) => {
    await loadManageable(tx, actor, id)
    await tx.user.update({ where: { id }, data: { passwordHash, mustChangePassword: true } })
    await tx.session.deleteMany({ where: { userId: id } })
    await audit(tx, actor.id, 'employee.password_reset', id)
  })
  res.json({ ok: true })
})
