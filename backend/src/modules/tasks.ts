import { Router } from 'express'
import { z } from 'zod'
import { db } from '../db.js'
import { assignablePeople, visibleDoctors, visibleTasks } from '../lib/access.js'
import { audit } from '../lib/audit.js'
import { dateSchema, today, toDateString } from '../lib/dates.js'
import { badRequest, conflict, notFound } from '../lib/errors.js'
import { optionalText, parseId } from '../lib/fields.js'
import { pageOf, pageSchema, PAGE_SIZE } from '../lib/paging.js'
import { actorOf, requireAny, type Actor } from '../middleware/auth.js'
import { TaskStatus, type Prisma } from '../generated/prisma/client.js'

export const tasksRouter = Router()

const mayView = requireAny('tasks.own', 'tasks.team', 'tasks.manage')
const mayGive = requireAny('tasks.team', 'tasks.manage')

const listSchema = z.object({
  status: z.enum(TaskStatus).optional().catch(undefined),
  /** mine: given to me; given: given by me; empty: everything I may see. */
  scope: z.enum(['mine', 'given']).optional().catch(undefined),
  assigneeId: z.uuid().optional().catch(undefined),
  page: pageSchema,
})

const canClose = (actor: Actor, task: { assignedById: string }) =>
  actor.permissions.has('tasks.manage') || task.assignedById === actor.id

tasksRouter.get('/', mayView, async (req, res) => {
  const actor = actorOf(req)
  const { status, scope, assigneeId, page } = listSchema.parse(req.query)
  const where: Prisma.TaskWhereInput = {
    AND: visibleTasks(actor),
    status,
    assigneeId: scope === 'mine' ? actor.id : assigneeId,
    assignedById: scope === 'given' ? actor.id : undefined,
  }
  const [total, tasks] = await Promise.all([
    db.task.count({ where }),
    db.task.findMany({
      where,
      include: {
        assignee: { select: { id: true, fullName: true } },
        assignedBy: { select: { id: true, fullName: true } },
        doctor: { select: { id: true, name: true, clinicName: true } },
      },
      // Open tasks first, the most urgent on top.
      orderBy: [{ status: 'asc' }, { dueDate: { sort: 'asc', nulls: 'last' } }, { createdAt: 'desc' }],
      ...pageOf(page),
    }),
  ])
  const now = today()
  res.json({
    total,
    pageSize: PAGE_SIZE,
    tasks: tasks.map((t) => ({
      id: t.id,
      title: t.title,
      details: t.details,
      dueDate: t.dueDate && toDateString(t.dueDate),
      isOverdue: t.status === 'OPEN' && !!t.dueDate && t.dueDate < now,
      status: t.status,
      doneNote: t.doneNote,
      closedAt: t.closedAt,
      createdAt: t.createdAt,
      assignee: t.assignee,
      assignedBy: t.assignedBy,
      doctor: t.doctor,
      canComplete: t.status === 'OPEN' && t.assigneeId === actor.id,
      canCancel: t.status === 'OPEN' && canClose(actor, t),
    })),
  })
})

tasksRouter.get('/assignees', mayGive, async (req, res) => {
  const actor = actorOf(req)
  const people = await db.user.findMany({
    where: assignablePeople(actor, 'tasks'),
    select: { id: true, fullName: true, roles: { select: { role: { select: { name: true } } } } },
    orderBy: { fullName: 'asc' },
  })
  res.json({ people: people.map((p) => ({ id: p.id, fullName: p.fullName, roles: p.roles.map((r) => r.role.name) })) })
})

const giveSchema = z.object({
  assigneeId: z.uuid('Choose who does it.'),
  title: z.string().trim().min(3, 'Enter what needs to be done.').max(150, 'Use at most 150 characters.'),
  details: optionalText(1000),
  dueDate: z
    .union([z.literal('').transform(() => null), dateSchema], { error: 'Enter a valid date.' })
    .refine((date) => date === null || date >= today(), 'The due date cannot be in the past.'),
  doctorId: z.union([z.literal('').transform(() => null), z.uuid()]).default(null),
  requestId: z.uuid(),
})

tasksRouter.post('/', mayGive, async (req, res) => {
  const actor = actorOf(req)
  const { requestId, ...data } = giveSchema.parse(req.body)
  const alreadyDone = () => db.task.findFirst({ where: { requestId, assignedById: actor.id } })
  if (!(await alreadyDone())) {
    const assignee = await db.user.findFirst({ where: { id: data.assigneeId, AND: assignablePeople(actor, 'tasks') } })
    if (!assignee) throw badRequest('Please check the highlighted fields.', { assigneeId: 'You cannot give tasks to this person.' })
    if (data.doctorId) {
      const doctor = await db.doctor.findFirst({ where: { id: data.doctorId, AND: visibleDoctors(actor) } })
      if (!doctor) throw badRequest('Please check the highlighted fields.', { doctorId: 'Doctor not found.' })
    }
    try {
      await db.$transaction(async (tx) => {
        const task = await tx.task.create({ data: { ...data, requestId, assignedById: actor.id } })
        await audit(tx, actor.id, 'task.given', task.id, { title: task.title, assigneeId: task.assigneeId })
      })
    } catch (error) {
      if (!(await alreadyDone())) throw error
    }
  }
  res.status(201).json({ ok: true })
})

async function closeTask(actor: Actor, id: string, to: 'DONE' | 'CANCELLED', note: string | null) {
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM tasks WHERE id = ${id}::uuid FOR UPDATE`
    const task = await tx.task.findFirst({ where: { id, AND: visibleTasks(actor) } })
    if (!task) throw notFound('Task not found.')
    if (task.status !== 'OPEN') throw conflict('This task is already closed.')
    if (to === 'DONE' && task.assigneeId !== actor.id) throw conflict('Only the person who was given the task can complete it.')
    if (to === 'CANCELLED' && !canClose(actor, task)) throw conflict('Only the person who gave the task can cancel it.')
    await tx.task.update({ where: { id }, data: { status: to, doneNote: note, closedAt: new Date() } })
    await audit(tx, actor.id, to === 'DONE' ? 'task.done' : 'task.cancelled', id, { note })
  })
}

const noteSchema = z.object({ note: optionalText(500) })

tasksRouter.post('/:id/done', requireAny('tasks.own'), async (req, res) => {
  const actor = actorOf(req)
  await closeTask(actor, parseId(req.params.id, 'Task not found.'), 'DONE', noteSchema.parse(req.body).note)
  res.json({ ok: true })
})

tasksRouter.post('/:id/cancel', mayGive, async (req, res) => {
  const actor = actorOf(req)
  await closeTask(actor, parseId(req.params.id, 'Task not found.'), 'CANCELLED', noteSchema.parse(req.body).note)
  res.json({ ok: true })
})
