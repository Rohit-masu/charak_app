import type { Prisma } from '../generated/prisma/client.js'
import type { Actor } from '../middleware/auth.js'

/**
 * Which records a user may see. Every query for doctors, photos and visits starts from these,
 * so lists, searches, details and photos can never disagree.
 */

/** Employees Admin has assigned to this Team Leader. */
const inTeamOf = (actor: Actor): Prisma.UserWhereInput => ({ teamLeaders: { some: { leaderId: actor.id } } })

export function visibleDoctors(actor: Actor): Prisma.DoctorWhereInput {
  if (actor.permissions.has('doctors.manage')) return {}
  const any: Prisma.DoctorWhereInput[] = []
  if (actor.permissions.has('doctors.own')) any.push({ assignedMrId: actor.id })
  if (actor.permissions.has('doctors.team')) any.push({ status: 'APPROVED', assignedMr: inTeamOf(actor) })
  return { OR: any }
}

export function visibleVisits(actor: Actor): Prisma.VisitWhereInput {
  if (actor.permissions.has('visits.view')) return {}
  const any: Prisma.VisitWhereInput[] = []
  if (actor.permissions.has('visits.own')) any.push({ mrId: actor.id })
  if (actor.permissions.has('visits.team')) any.push({ mr: inTeamOf(actor) })
  return { OR: any }
}

export function visibleOrders(actor: Actor): Prisma.OrderWhereInput {
  if (actor.permissions.has('orders.manage') || actor.permissions.has('reports.view')) return {}
  const any: Prisma.OrderWhereInput[] = []
  if (actor.permissions.has('orders.own')) any.push({ mrId: actor.id })
  if (actor.permissions.has('orders.team')) any.push({ mr: inTeamOf(actor) })
  return { OR: any }
}

/** Rupee amounts of orders: hidden from someone who sees an order only as Team Leader (DEC-020). */
export const seesOrderAmounts = (actor: Actor, order: { mrId: string }) =>
  actor.permissions.has('orders.manage') ||
  actor.permissions.has('payments.manage') ||
  actor.permissions.has('reports.view') ||
  (actor.permissions.has('orders.own') && order.mrId === actor.id)

export function visibleAttendance(actor: Actor): Prisma.AttendanceWhereInput {
  if (actor.permissions.has('attendance.view')) return {}
  const any: Prisma.AttendanceWhereInput[] = []
  if (actor.permissions.has('attendance.own')) any.push({ userId: actor.id })
  if (actor.permissions.has('attendance.team')) any.push({ user: inTeamOf(actor) })
  return { OR: any }
}

export function visibleTasks(actor: Actor): Prisma.TaskWhereInput {
  if (actor.permissions.has('tasks.manage')) return {}
  const any: Prisma.TaskWhereInput[] = []
  if (actor.permissions.has('tasks.own')) any.push({ assigneeId: actor.id })
  if (actor.permissions.has('tasks.team')) any.push({ assignee: inTeamOf(actor) }, { assignedById: actor.id })
  return { OR: any }
}

/** Employees this user may give a task to, or set a target for. */
export function assignablePeople(actor: Actor, kind: 'tasks' | 'targets'): Prisma.UserWhereInput {
  if (actor.permissions.has(`${kind}.manage`)) return { isActive: true }
  if (actor.permissions.has(`${kind}.team`)) return { isActive: true, ...inTeamOf(actor) }
  return { id: { in: [] } }
}

export function visibleTargets(actor: Actor): Prisma.TargetWhereInput {
  if (actor.permissions.has('targets.manage') || actor.permissions.has('reports.view')) return {}
  const any: Prisma.TargetWhereInput[] = []
  if (actor.permissions.has('targets.own')) any.push({ userId: actor.id })
  if (actor.permissions.has('targets.team')) any.push({ user: inTeamOf(actor) })
  return { OR: any }
}

/** People a user may choose in filters. */
export function visiblePeople(actor: Actor): Prisma.UserWhereInput {
  const { permissions } = actor
  const everyone = [
    'doctors.manage',
    'visits.view',
    'orders.manage',
    'attendance.view',
    'tasks.manage',
    'targets.manage',
    'reports.view',
  ] as const
  if (everyone.some((p) => permissions.has(p))) return {}
  const any: Prisma.UserWhereInput[] = [{ id: actor.id }]
  const team = ['doctors.team', 'visits.team', 'orders.team', 'attendance.team', 'tasks.team', 'targets.team'] as const
  if (team.some((p) => permissions.has(p))) any.push(inTeamOf(actor))
  return { OR: any }
}
