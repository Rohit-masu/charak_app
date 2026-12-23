import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db.js'
import { audit } from '../lib/audit.js'
import { badRequest, forbidden, notFound } from '../lib/errors.js'
import { actorOf, requireAny } from '../middleware/auth.js'
import { ADMIN_ROLE, ALL_PERMISSIONS, isPermission, PERMISSIONS, type Permission } from '../permissions.js'

export const rolesRouter = Router()

rolesRouter.get('/', requireAny('roles.view', 'roles.manage', 'employees.manage'), async (_req, res) => {
  const roles = await db.role.findMany({
    include: { permissions: true, _count: { select: { users: true } } },
    orderBy: { name: 'asc' },
  })
  res.json({
    permissions: ALL_PERMISSIONS.map((key) => ({ key, label: PERMISSIONS[key] })),
    roles: roles.map((role) => ({
      id: role.id,
      key: role.key,
      name: role.name,
      userCount: role._count.users,
      editable: role.key !== ADMIN_ROLE,
      permissions:
        role.key === ADMIN_ROLE ? ALL_PERMISSIONS : role.permissions.map((p) => p.permission).filter(isPermission),
    })),
  })
})

const updateSchema = z.object({
  permissions: z
    .array(z.enum(ALL_PERMISSIONS as [Permission, ...Permission[]]))
    .transform((list) => [...new Set(list)]),
})

rolesRouter.put('/:id/permissions', requireAny('roles.manage'), async (req, res) => {
  const actor = actorOf(req)
  const id = z.uuid().safeParse(req.params.id)
  if (!id.success) throw notFound('Role not found.')
  const { permissions } = updateSchema.parse(req.body)

  await db.$transaction(async (tx) => {
    // Lock the role so that two simultaneous edits cannot mix.
    await tx.$queryRaw`SELECT id FROM roles WHERE id = ${id.data}::uuid FOR UPDATE`
    const role = await tx.role.findUnique({ where: { id: id.data }, include: { permissions: true } })
    if (!role) throw notFound('Role not found.')
    if (role.key === ADMIN_ROLE) throw badRequest('The Admin role always has every permission.')

    const before = role.permissions.map((p) => p.permission).sort()
    const after: string[] = [...permissions].sort()
    if (!actor.isAdmin) {
      if (actor.roles.some((r) => r.id === role.id)) throw forbidden('You cannot change your own role.')
      const changed = [...after.filter((p) => !before.includes(p)), ...before.filter((p) => !after.includes(p))]
      if (changed.some((p) => !actor.permissions.has(p as Permission))) {
        throw forbidden('You can only change permissions that you hold yourself.')
      }
    }
    await tx.rolePermission.deleteMany({ where: { roleId: role.id } })
    await tx.rolePermission.createMany({ data: after.map((permission) => ({ roleId: role.id, permission })) })
    await audit(tx, actor.id, 'role.permissions_changed', role.id, { before, after })
  })
  res.json({ ok: true })
})
