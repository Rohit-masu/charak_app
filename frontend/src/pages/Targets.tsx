import { useQuery } from '@tanstack/react-query'
import { Pencil, Plus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { EmptyState, PageHeader, QueryView } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Dialog, DialogActions } from '@/components/ui/dialog'
import { FormError, SelectField, TextField } from '@/components/ui/field'
import { api, fieldErrors, formError } from '@/lib/api'
import { can, type Me } from '@/lib/auth'
import { money } from '@/lib/products'
import { monthInIndia, showMonth, type TargetRow } from '@/lib/sales'
import { useSave } from '@/lib/save'
import { cn } from '@/lib/utils'

export function TargetsPage({ user }: { user: Me }) {
  const manage = can(user, 'targets.manage')
  const [month, setMonth] = useState(monthInIndia())
  const [editing, setEditing] = useState<TargetRow | 'new' | null>(null)
  const query = useQuery({
    queryKey: ['targets', month],
    queryFn: () => api<{ month: string; targets: TargetRow[] }>(`/targets?month=${month}`),
  })

  return (
    <>
      <PageHeader
        title="Targets"
        text="Progress is counted from visits and orders. Cancelled orders do not count."
        action={
          manage && (
            <Button onClick={() => setEditing('new')}>
              <Plus /> Set a target
            </Button>
          )
        }
      />
      <div className="mb-4 w-48">
        <TextField label="Month" type="month" value={month} onChange={(e) => setMonth(e.target.value || monthInIndia())} />
      </div>
      <QueryView query={query}>
        {({ targets }) =>
          targets.length === 0 ? (
            <EmptyState title={`No targets for ${showMonth(month)}`} text={manage ? 'Set a target to start tracking progress.' : undefined} />
          ) : (
            <ul className="grid gap-3 md:grid-cols-2">
              {targets.map((t) => (
                <li key={t.id} className="rounded-xl border border-sandstone bg-paper p-4">
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold">{t.user.fullName}</p>
                      <p className="text-xs text-muted">
                        {t.orders} {t.orders === 1 ? 'order' : 'orders'} · set by {t.setBy}
                      </p>
                    </div>
                    {manage && (
                      <Button variant="ghost" className="-m-2 px-3" onClick={() => setEditing(t)}>
                        <Pencil /> Edit<span className="sr-only"> target of {t.user.fullName}</span>
                      </Button>
                    )}
                  </div>
                  <Progress label="Visits" done={String(t.visits.done)} target={String(t.visits.target)} percent={t.visits.percent} />
                  {t.orderValue && (
                    <Progress
                      label="Order value"
                      done={money(t.orderValue.done)}
                      target={t.orderValue.target ? money(t.orderValue.target) : null}
                      percent={t.orderValue.percent}
                    />
                  )}
                </li>
              ))}
            </ul>
          )
        }
      </QueryView>
      {editing && (
        <TargetForm
          month={month}
          target={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}

function Progress({ label, done, target, percent }: { label: string; done: string; target: string | null; percent: number | null }) {
  const width = Math.min(100, percent ?? 0)
  return (
    <div className="mt-3">
      <div className="mb-1 flex justify-between text-sm">
        <span className="text-muted">{label}</span>
        <span className="tabular-nums">
          <span className="font-semibold">{done}</span>
          {target && <span className="text-muted"> of {target}</span>}
          {percent !== null && <span className="ml-2 font-semibold">{percent}%</span>}
        </span>
      </div>
      {target && (
        <div className="h-2 overflow-hidden rounded-full bg-sand" role="progressbar" aria-label={label} aria-valuenow={width} aria-valuemin={0} aria-valuemax={100}>
          <div className={cn('h-full rounded-full', width >= 100 ? 'bg-success' : 'bg-bronze-dark')} style={{ width: `${width}%` }} />
        </div>
      )}
    </div>
  )
}

function TargetForm({ month, target, onClose }: { month: string; target?: TargetRow; onClose: () => void }) {
  const people = useQuery({
    queryKey: ['target-people'],
    queryFn: async () => (await api<{ people: { id: string; fullName: string }[] }>('/targets/people')).people,
    enabled: !target,
  })
  const save = useSave('/targets', 'PUT', onClose)
  const errors = fieldErrors(save.error)
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>
    save.mutate({ ...values, userId: target?.user.id ?? values.userId, visits: Number(values.visits) })
  }
  return (
    <Dialog title={target ? `Target of ${target.user.fullName}` : 'Set a target'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" autoComplete="off">
        <FormError message={formError(save.error)} />
        {!target && (
          <>
            <SelectField
              label="Employee"
              name="userId"
              required
              options={[['', people.isPending ? 'Loading…' : 'Choose an employee'], ...(people.data ?? []).map((p) => [p.id, p.fullName])]}
            />
            {errors.userId && <p className="text-sm text-danger">{errors.userId}</p>}
          </>
        )}
        <TextField label="Month" name="month" type="month" defaultValue={month} required error={errors.month} />
        <div className="grid grid-cols-2 gap-4">
          <TextField label="Visits" name="visits" inputMode="numeric" defaultValue={target?.visits.target ?? ''} required error={errors.visits} />
          <TextField
            label="Order value (₹, optional)"
            name="orderValue"
            inputMode="decimal"
            defaultValue={target?.orderValue?.target ?? ''}
            error={errors.orderValue}
          />
        </div>
        <p className="text-sm text-muted">Saving again for the same month changes the target.</p>
        <DialogActions onCancel={onClose} pending={save.isPending} submitLabel="Save target" />
      </form>
    </Dialog>
  )
}
