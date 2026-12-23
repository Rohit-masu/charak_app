import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil } from 'lucide-react'
import { useState } from 'react'
import { Badge, EmptyState, PageHeader, QueryView, StatusBadge } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Dialog, DialogActions } from '@/components/ui/dialog'
import { CheckRow, FormError } from '@/components/ui/field'
import { api, formError } from '@/lib/api'
import type { Employee } from '@/lib/auth'

interface Team {
  id: string
  fullName: string
  username: string
  isActive: boolean
  memberIds: string[]
}

export function TeamsPage() {
  const [editing, setEditing] = useState<Team | null>(null)
  const query = useQuery({
    queryKey: ['teams'],
    queryFn: async () => {
      const [{ teams }, { employees }] = await Promise.all([
        api<{ teams: Team[] }>('/teams'),
        api<{ employees: Employee[] }>('/employees'),
      ])
      return { teams, employees }
    },
  })

  return (
    <>
      <PageHeader title="Teams" text="Choose which employees each Team Leader can access." />
      <QueryView query={query}>
        {({ teams, employees }) =>
          teams.length === 0 ? (
            <EmptyState title="No Team Leaders yet" text="Give an employee the Team Leader role first." />
          ) : (
            <ul className="grid gap-3 lg:grid-cols-2">
              {teams.map((team) => (
                <li key={team.id} className="rounded-xl border border-sandstone bg-paper p-4">
                  <div className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <h2 className="text-lg font-medium">{team.fullName}</h2>
                      <p className="text-sm text-muted">
                        {team.memberIds.length} {team.memberIds.length === 1 ? 'employee' : 'employees'}
                      </p>
                    </div>
                    {!team.isActive && <StatusBadge active={false} />}
                    <Button variant="outline" onClick={() => setEditing(team)}>
                      <Pencil /> Edit<span className="sr-only"> team of {team.fullName}</span>
                    </Button>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {employees
                      .filter((e) => team.memberIds.includes(e.id))
                      .map((e) => (
                        <Badge key={e.id}>{e.fullName}</Badge>
                      ))}
                  </div>
                </li>
              ))}
            </ul>
          )
        }
      </QueryView>
      {editing && query.data && <TeamForm team={editing} employees={query.data.employees} onClose={() => setEditing(null)} />}
    </>
  )
}

function TeamForm({ team, employees, onClose }: { team: Team; employees: Employee[]; onClose: () => void }) {
  const queryClient = useQueryClient()
  const [memberIds, setMemberIds] = useState(team.memberIds)
  const save = useMutation({
    mutationFn: () => api(`/teams/${team.id}`, 'PUT', { memberIds }),
    onSuccess: async () => {
      await queryClient.invalidateQueries()
      onClose()
    },
  })
  // Inactive members stay listed so that they can be removed.
  const choices = employees.filter(
    (e) =>
      e.id !== team.id &&
      (team.memberIds.includes(e.id) || (e.isActive && !e.roles.some((r) => r.key === 'ADMIN'))),
  )

  return (
    <Dialog title={`Team of ${team.fullName}`} description="Only the selected employees are visible to this Team Leader." onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault()
          save.mutate()
        }}
      >
        <FormError message={formError(save.error)} />
        {choices.length === 0 ? (
          <p className="text-sm text-muted">There are no other employees to choose yet.</p>
        ) : (
          <div className="max-h-80 overflow-y-auto rounded-lg border border-sandstone p-1">
            {choices.map((e) => (
              <CheckRow
                key={e.id}
                label={e.fullName}
                detail={e.roles.map((r) => r.name).join(', ') + (e.isActive ? '' : ' · Inactive')}
                checked={memberIds.includes(e.id)}
                onChange={(event) =>
                  setMemberIds(event.target.checked ? [...memberIds, e.id] : memberIds.filter((id) => id !== e.id))
                }
              />
            ))}
          </div>
        )}
        <DialogActions onCancel={onClose} pending={save.isPending} submitLabel="Save team" />
      </form>
    </Dialog>
  )
}
