import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Badge, PageHeader, QueryView } from '@/components/states'
import { Button } from '@/components/ui/button'
import { CheckRow, FormError } from '@/components/ui/field'
import { api, formError } from '@/lib/api'
import { can, type Me, type Permission } from '@/lib/auth'

interface Role {
  id: string
  key: string
  name: string
  userCount: number
  editable: boolean
  permissions: Permission[]
}
interface RolesData {
  permissions: { key: Permission; label: string }[]
  roles: Role[]
}

export function RolesPage({ user }: { user: Me }) {
  const query = useQuery({ queryKey: ['roles'], queryFn: () => api<RolesData>('/roles') })
  return (
    <>
      <PageHeader title="Roles" text="What each role is allowed to do. Changes apply immediately." />
      <QueryView query={query}>
        {(data) => (
          <div className="grid items-start gap-4 lg:grid-cols-2">
            {data.roles.map((role) => (
              // A new key resets the form when the saved permissions change.
              <RoleCard key={role.id + role.permissions.join()} role={role} all={data.permissions} user={user} />
            ))}
          </div>
        )}
      </QueryView>
    </>
  )
}

function RoleCard({ role, all, user }: { role: Role; all: RolesData['permissions']; user: Me }) {
  const queryClient = useQueryClient()
  const [selected, setSelected] = useState(role.permissions)
  const save = useMutation({
    mutationFn: () => api(`/roles/${role.id}/permissions`, 'PUT', { permissions: selected }),
    onSuccess: () => queryClient.invalidateQueries(),
  })
  const own = !user.isAdmin && user.roles.some((r) => r.id === role.id)
  const editable = role.editable && !own && can(user, 'roles.manage')
  const changed = selected.length !== role.permissions.length || selected.some((p) => !role.permissions.includes(p))

  return (
    <section className="rounded-xl border border-sandstone bg-paper p-4">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="text-lg font-medium">{role.name}</h2>
        <Badge>
          {role.userCount} {role.userCount === 1 ? 'person' : 'people'}
        </Badge>
      </div>
      {!role.editable && <p className="mb-1 px-3 text-sm text-muted">Admin always has every permission.</p>}
      {all.map(({ key, label }) => (
        <CheckRow
          key={key}
          label={label}
          checked={selected.includes(key)}
          disabled={!editable || !can(user, key)}
          onChange={(e) => setSelected(e.target.checked ? [...selected, key] : selected.filter((p) => p !== key))}
        />
      ))}
      <FormError message={formError(save.error)} />
      {editable && changed && (
        <div className="mt-3 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setSelected(role.permissions)}>
            Undo
          </Button>
          <Button disabled={save.isPending} onClick={() => save.mutate()}>
            {save.isPending ? 'Saving…' : 'Save'}
          </Button>
        </div>
      )}
    </section>
  )
}
