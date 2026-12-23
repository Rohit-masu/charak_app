import { useQuery } from '@tanstack/react-query'
import { Check, Plus, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Pager } from '@/components/Pager'
import { Badge, EmptyState, PageHeader, QueryView } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Dialog, DialogActions } from '@/components/ui/dialog'
import { Filter, FormError, SelectField, TextField } from '@/components/ui/field'
import { api, fieldErrors, formError } from '@/lib/api'
import { can, type Me } from '@/lib/auth'
import { todayInIndia } from '@/lib/doctors'
import { showDate } from '@/lib/products'
import { queryOf, type Task } from '@/lib/sales'
import { newRequestId, useSave } from '@/lib/save'

const STATUS = [
  ['OPEN', 'Open'],
  ['DONE', 'Done'],
  ['CANCELLED', 'Cancelled'],
]

export function TasksPage({ user }: { user: Me }) {
  const gives = can(user, 'tasks.team') || can(user, 'tasks.manage')
  const [status, setStatus] = useState('OPEN')
  const [scope, setScope] = useState(gives ? '' : 'mine')
  const [page, setPage] = useState(1)
  const [giving, setGiving] = useState(false)
  const [closing, setClosing] = useState<{ task: Task; action: 'done' | 'cancel' } | null>(null)
  const search = queryOf({ status, scope, page })
  const query = useQuery({
    queryKey: ['tasks', search],
    queryFn: () => api<{ tasks: Task[]; total: number; pageSize: number }>(`/tasks${search}`),
  })
  const change = (set: (value: string) => void) => (value: string) => {
    set(value)
    setPage(1)
  }

  return (
    <>
      <PageHeader
        title="Tasks"
        text={gives ? 'Give work to your team and see when it is done.' : 'Work given to you by the office or your Team Leader.'}
        action={
          gives && (
            <Button onClick={() => setGiving(true)}>
              <Plus /> Give a task
            </Button>
          )
        }
      />
      <div className="mb-4 flex flex-wrap gap-3">
        <Filter label="Status" all="Any status" value={status} onChange={change(setStatus)} options={STATUS} />
        {gives && (
          <Filter
            label="Show"
            all="All tasks I can see"
            value={scope}
            onChange={change(setScope)}
            options={[
              ['given', 'Given by me'],
              ...(can(user, 'tasks.own') ? [['mine', 'Given to me']] : []),
            ]}
          />
        )}
      </div>
      <QueryView query={query}>
        {({ tasks, total, pageSize }) =>
          tasks.length === 0 ? (
            <EmptyState title={status === 'OPEN' ? 'No open tasks' : 'No tasks found'} />
          ) : (
            <>
              <ul className="space-y-3">
                {tasks.map((t) => (
                  <li key={t.id} className="rounded-xl border border-sandstone bg-paper p-4">
                    <div className="flex flex-wrap items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold break-words">{t.title}</p>
                        <p className="text-sm text-muted">
                          {t.assignee.id === user.id ? `From ${t.assignedBy.fullName}` : `For ${t.assignee.fullName}`}
                          {t.dueDate && ` · due ${showDate(t.dueDate)}`}
                          {t.doctor && (
                            <>
                              {' · '}
                              <Link to={`/doctors/${t.doctor.id}`} className="underline decoration-sandstone underline-offset-4">
                                {t.doctor.name}
                              </Link>
                            </>
                          )}
                        </p>
                      </div>
                      {t.status === 'OPEN' ? (
                        t.isOverdue ? <Badge tone="danger">Overdue</Badge> : <Badge>Open</Badge>
                      ) : (
                        <Badge tone={t.status === 'DONE' ? 'success' : 'danger'}>{t.status === 'DONE' ? 'Done' : 'Cancelled'}</Badge>
                      )}
                    </div>
                    {t.details && <p className="mt-2 text-sm break-words whitespace-pre-line">{t.details}</p>}
                    {t.doneNote && <p className="mt-2 rounded-lg bg-sand px-3 py-2 text-sm">“{t.doneNote}”</p>}
                    {(t.canComplete || t.canCancel) && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {t.canComplete && (
                          <Button onClick={() => setClosing({ task: t, action: 'done' })}>
                            <Check /> Mark done
                          </Button>
                        )}
                        {t.canCancel && (
                          <Button variant="ghost" onClick={() => setClosing({ task: t, action: 'cancel' })}>
                            <X /> Cancel task
                          </Button>
                        )}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
              <Pager page={page} total={total} pageSize={pageSize} onPage={setPage} />
            </>
          )
        }
      </QueryView>
      {giving && <GiveTask onClose={() => setGiving(false)} />}
      {closing && <CloseTask {...closing} onClose={() => setClosing(null)} />}
    </>
  )
}

function GiveTask({ onClose }: { onClose: () => void }) {
  const people = useQuery({
    queryKey: ['task-assignees'],
    queryFn: async () => (await api<{ people: { id: string; fullName: string; roles: string[] }[] }>('/tasks/assignees')).people,
  })
  const save = useSave('/tasks', 'POST', onClose)
  const errors = fieldErrors(save.error)
  const [requestId] = useState(newRequestId)
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    save.mutate({ ...Object.fromEntries(new FormData(event.currentTarget)), doctorId: '', requestId })
  }
  return (
    <Dialog title="Give a task" onClose={onClose}>
      <QueryView query={people}>
        {(list) =>
          list.length === 0 ? (
            <EmptyState title="Nobody to give tasks to" text="Admin assigns team members to Team Leaders under Teams." />
          ) : (
            <form onSubmit={submit} className="space-y-4" autoComplete="off">
              <FormError message={formError(save.error)} />
              <SelectField
                label="For"
                name="assigneeId"
                required
                options={[['', 'Choose a person'], ...list.map((p) => [p.id, `${p.fullName}${p.roles.length ? ` (${p.roles.join(', ')})` : ''}`])]}
              />
              {errors.assigneeId && <p className="text-sm text-danger">{errors.assigneeId}</p>}
              <TextField label="What needs to be done" name="title" required minLength={3} maxLength={150} error={errors.title} />
              <TextField label="Details (optional)" name="details" maxLength={1000} error={errors.details} />
              <TextField label="Due date (optional)" name="dueDate" type="date" min={todayInIndia()} error={errors.dueDate} />
              <DialogActions onCancel={onClose} pending={save.isPending} submitLabel="Give task" />
            </form>
          )
        }
      </QueryView>
    </Dialog>
  )
}

function CloseTask({ task, action, onClose }: { task: Task; action: 'done' | 'cancel'; onClose: () => void }) {
  const save = useSave(`/tasks/${task.id}/${action}`, 'POST', onClose)
  const errors = fieldErrors(save.error)
  return (
    <Dialog title={action === 'done' ? 'Mark as done?' : 'Cancel this task?'} description={task.title} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          save.mutate({ note: new FormData(e.currentTarget).get('note') })
        }}
        className="space-y-4"
      >
        <FormError message={formError(save.error)} />
        <TextField label={action === 'done' ? 'What was done (optional)' : 'Reason (optional)'} name="note" maxLength={500} error={errors.note} />
        <DialogActions onCancel={onClose} pending={save.isPending} submitLabel={action === 'done' ? 'Mark done' : 'Cancel task'} danger={action === 'cancel'} />
      </form>
    </Dialog>
  )
}
