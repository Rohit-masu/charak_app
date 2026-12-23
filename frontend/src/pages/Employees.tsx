import { useQuery } from '@tanstack/react-query'
import { KeyRound, Pencil, Plus, UserCheck, UserX } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Badge, EmptyState, PageHeader, QueryView, StatusBadge } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Dialog, DialogActions } from '@/components/ui/dialog'
import { CheckRow, Filter, FormError, Input, TextField } from '@/components/ui/field'
import { api, fieldErrors, formError } from '@/lib/api'
import { can, type Employee, type Me, type RoleRef } from '@/lib/auth'
import { useSave } from '@/lib/save'

type Action = { type: 'add' } | { type: 'edit' | 'password' | 'status'; employee: Employee }

export function EmployeesPage({ user }: { user: Me }) {
  const [action, setAction] = useState<Action | null>(null)
  const [search, setSearch] = useState('')
  const [role, setRole] = useState('')
  const [status, setStatus] = useState('')
  const query = useQuery({
    queryKey: ['employees'],
    queryFn: async () => (await api<{ employees: Employee[] }>('/employees')).employees,
  })
  const manage = can(user, 'employees.manage')
  const close = () => setAction(null)

  return (
    <>
      <PageHeader
        title="Employees"
        text="Everyone who can use this application."
        action={
          manage && (
            <Button onClick={() => setAction({ type: 'add' })}>
              <Plus /> Add employee
            </Button>
          )
        }
      />
      <QueryView query={query}>
        {(employees) => {
          const roleNames = [...new Set(employees.flatMap((e) => e.roles.map((r) => r.name)))].sort()
          const text = search.trim().toLowerCase()
          const shown = employees.filter(
            (e) =>
              (!text || [e.fullName, e.username, e.phone ?? ''].some((v) => v.toLowerCase().includes(text))) &&
              (!role || e.roles.some((r) => r.name === role)) &&
              (!status || e.isActive === (status === 'active')),
          )
          return (
            <>
              <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_auto_auto]">
                <Input type="search" aria-label="Search employees" placeholder="Search name, username or phone" value={search} onChange={(e) => setSearch(e.target.value)} />
                <Filter label="Role" all="All roles" value={role} onChange={setRole} options={roleNames.map((n) => [n, n])} />
                <Filter label="Status" all="Any status" value={status} onChange={setStatus} options={[['active', 'Active'], ['inactive', 'Inactive']]} />
              </div>
              {shown.length === 0 ? (
                <EmptyState title="No employees found" text="Try a different search or filter." />
              ) : (
                <ul className="divide-y divide-sandstone rounded-xl border border-sandstone bg-paper">
                  {shown.map((employee) => (
                    <li key={employee.id} className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">
                          {employee.fullName} {employee.id === user.id && <span className="font-normal text-muted">(you)</span>}
                        </p>
                        <p className="text-sm break-words text-muted">
                          {employee.username}
                          {employee.phone && ` · ${employee.phone}`}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {employee.roles.map((r) => (
                          <Badge key={r.id}>{r.name}</Badge>
                        ))}
                        <StatusBadge active={employee.isActive} />
                      </div>
                      {manage && (
                        <div className="flex gap-1">
                          <Button variant="ghost" className="px-3" onClick={() => setAction({ type: 'edit', employee })}>
                            <Pencil /> Edit<span className="sr-only"> {employee.fullName}</span>
                          </Button>
                          {employee.id !== user.id && (
                            <>
                              <Button variant="ghost" className="px-3" onClick={() => setAction({ type: 'password', employee })}>
                                <KeyRound /> Reset<span className="sr-only"> password of {employee.fullName}</span>
                              </Button>
                              <Button variant="ghost" className="px-3" onClick={() => setAction({ type: 'status', employee })}>
                                {employee.isActive ? <UserX /> : <UserCheck />}
                                {employee.isActive ? 'Deactivate' : 'Activate'}
                                <span className="sr-only"> {employee.fullName}</span>
                              </Button>
                            </>
                          )}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </>
          )
        }}
      </QueryView>
      {action?.type === 'add' && <EmployeeForm user={user} onClose={close} />}
      {action?.type === 'edit' && <EmployeeForm user={user} employee={action.employee} onClose={close} />}
      {action?.type === 'password' && <PasswordForm employee={action.employee} onClose={close} />}
      {action?.type === 'status' && <StatusForm employee={action.employee} onClose={close} />}
    </>
  )
}

function EmployeeForm({ user, employee, onClose }: { user: Me; employee?: Employee; onClose: () => void }) {
  const roles = useQuery({
    queryKey: ['roles'],
    queryFn: () => api<{ roles: RoleRef[] }>('/roles'),
  })
  const [roleIds, setRoleIds] = useState(employee?.roles.map((r) => r.id) ?? [])
  const save = useSave(employee ? `/employees/${employee.id}` : '/employees', employee ? 'PUT' : 'POST', onClose)
  const errors = fieldErrors(save.error)
  const isSelf = employee?.id === user.id

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    save.mutate({ ...Object.fromEntries(new FormData(event.currentTarget)), roleIds })
  }

  return (
    <Dialog title={employee ? `Edit ${employee.fullName}` : 'Add employee'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" autoComplete="off">
        <FormError message={formError(save.error)} />
        <TextField label="Full name" name="fullName" defaultValue={employee?.fullName} required error={errors.fullName} />
        <TextField label="Mobile number (optional)" name="phone" type="tel" inputMode="tel" defaultValue={employee?.phone ?? ''} error={errors.phone} />
        {!employee && (
          <>
            <TextField label="Username" name="username" autoCapitalize="none" spellCheck={false} required hint="Used to log in. It cannot be changed later." error={errors.username} />
            <TextField label="Temporary password" name="password" autoComplete="new-password" minLength={10} required hint="At least 10 characters. They must change it at first login." error={errors.password} />
          </>
        )}
        <fieldset disabled={isSelf}>
          <legend className="mb-1 text-sm font-semibold">Roles</legend>
          <QueryView query={roles}>
            {(data) => (
              <div className="rounded-lg border border-sandstone p-1">
                {data.roles.map((r) => (
                  <CheckRow
                    key={r.id}
                    label={r.name}
                    checked={roleIds.includes(r.id)}
                    onChange={(e) => setRoleIds(e.target.checked ? [...roleIds, r.id] : roleIds.filter((id) => id !== r.id))}
                  />
                ))}
              </div>
            )}
          </QueryView>
          {isSelf && <p className="mt-1 text-sm text-muted">You cannot change your own roles.</p>}
          {errors.roleIds && <p className="mt-1 text-sm text-danger">{errors.roleIds}</p>}
        </fieldset>
        <DialogActions onCancel={onClose} pending={save.isPending} submitLabel={employee ? 'Save changes' : 'Add employee'} />
      </form>
    </Dialog>
  )
}

function PasswordForm({ employee, onClose }: { employee: Employee; onClose: () => void }) {
  const save = useSave(`/employees/${employee.id}/reset-password`, 'POST', onClose)
  return (
    <Dialog
      title={`Reset password of ${employee.fullName}`}
      description="They will be logged out everywhere and must choose a new password at the next login."
      onClose={onClose}
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault()
          save.mutate(Object.fromEntries(new FormData(event.currentTarget)))
        }}
      >
        <FormError message={formError(save.error)} />
        <TextField label="Temporary password" name="password" autoComplete="new-password" minLength={10} required hint="At least 10 characters." error={fieldErrors(save.error).password} />
        <DialogActions onCancel={onClose} pending={save.isPending} submitLabel="Reset password" />
      </form>
    </Dialog>
  )
}

function StatusForm({ employee, onClose }: { employee: Employee; onClose: () => void }) {
  const save = useSave(`/employees/${employee.id}/status`, 'PUT', onClose)
  const { isActive } = employee
  return (
    <Dialog
      title={`${isActive ? 'Deactivate' : 'Activate'} ${employee.fullName}?`}
      description={
        isActive
          ? 'They will be logged out and unable to log in. Their records stay in the system.'
          : 'They will be able to log in again with their existing password.'
      }
      onClose={onClose}
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault()
          save.mutate({ isActive: !isActive })
        }}
      >
        <FormError message={formError(save.error)} />
        <DialogActions onCancel={onClose} pending={save.isPending} submitLabel={isActive ? 'Deactivate' : 'Activate'} danger={isActive} />
      </form>
    </Dialog>
  )
}
