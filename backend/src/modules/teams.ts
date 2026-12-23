import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db.js'
import { audit } from '../lib/audit.js'
import { badRequest, forbidden, notFound } from '../lib/errors.js'
import { actorOf, requireAny } from '../middleware/auth.js'
import { ADMIN_ROLE, TL_ROLE } from '../permissions.js'

export const teamsRouter = Router()

/** The signed-in Team Leader's own assigned employees. Never takes a leader id from the request. */
teamsRouter.get('/mine', requireAny('team.view'), async (req, res) => {
  const assignments = await db.teamAssignment.findMany({
    where: { leaderId: actorOf(req).id },
    select: {
      member: {
        select: {
          id: true,
          fullName: true,
          phone: true,
          isActive: true,
          roles: { select: { role: { select: { id: true, key: true, name: true } } } },
        },
      },
    },
    orderBy: { member: { fullName: 'asc' } },
  })
  res.json({ members: assignments.map(({ member }) => ({ ...member, roles: member.roles.map((r) => r.role) })) })
})

teamsRouter.get('/', requireAny('teams.manage'), async (_req, res) => {
  const leaders = await db.user.findMany({
    where: { roles: { some: { role: { key: TL_ROLE } } } },
    select: { id: true, fullName: true, username: true, isActive: true, teamMembers: { select: { memberId: true } } },
    orderBy: [{ isActive: 'desc' }, { fullName: 'asc' }],
  })
  res.json({
    teams: leaders.map(({ teamMembers, ...leader }) => ({ ...leader, memberIds: teamMembers.map((m) => m.memberId) })),
  })
})

const updateSchema = z.object({ memberIds: z.array(z.uuid()).transform((list) => [...new Set(list)]) })

teamsRouter.put('/:leaderId', requireAny('teams.manage'), async (req, res) => {
  const actor = actorOf(req)
  const leaderId = z.uuid().safeParse(req.params.leaderId)
  if (!leaderId.success) throw notFound('Team Leader not found.')
  const id = leaderId.data
  const { memberIds } = updateSchema.parse(req.body)
  if (id === actor.id && !actor.isAdmin) throw forbidden('You cannot change your own team.')
  if (memberIds.includes(id)) throw badRequest('A Team Leader cannot be a member of their own team.')

  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${id}::uuid FOR UPDATE`
    const leader = await tx.user.findFirst({
      where: { id, roles: { some: { role: { key: TL_ROLE } } } },
      include: { teamMembers: true },
    })
    if (!leader) throw notFound('Team Leader not found.')

    const before = leader.teamMembers.map((m) => m.memberId)
    const added = memberIds.filter((m) => !before.includes(m))
    const removed = before.filter((m) => !memberIds.includes(m))
    const assignable = await tx.user.count({
      where: { id: { in: added }, isActive: true, roles: { none: { role: { key: ADMIN_ROLE } } } },
    })
    if (assignable !== added.length) throw badRequest('Only active employees who are not Admin can be assigned.')

    await tx.teamAssignment.deleteMany({ where: { leaderId: id, memberId: { in: removed } } })
    await tx.teamAssignment.createMany({ data: added.map((memberId) => ({ leaderId: id, memberId })) })
    await audit(tx, actor.id, 'team.changed', id, { added, removed })
  })
  res.json({ ok: true })
})
