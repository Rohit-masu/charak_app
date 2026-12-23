import { useQuery } from '@tanstack/react-query'
import { Phone } from 'lucide-react'
import { Badge, EmptyState, PageHeader, QueryView, StatusBadge } from '@/components/states'
import { api } from '@/lib/api'
import type { Employee } from '@/lib/auth'

export function MyTeamPage() {
  const query = useQuery({
    queryKey: ['my-team'],
    queryFn: async () => (await api<{ members: Omit<Employee, 'username'>[] }>('/teams/mine')).members,
  })
  return (
    <>
      <PageHeader title="My team" text="Employees Admin has assigned to you." />
      <QueryView query={query}>
        {(members) =>
          members.length === 0 ? (
            <EmptyState title="No one assigned yet" text="Admin has not assigned any employees to you." />
          ) : (
            <ul className="divide-y divide-sandstone rounded-xl border border-sandstone bg-paper">
              {members.map((member) => (
                <li key={member.id} className="flex flex-wrap items-center gap-3 p-4">
                  <p className="min-w-40 flex-1 font-semibold">{member.fullName}</p>
                  {member.roles.map((r) => (
                    <Badge key={r.id}>{r.name}</Badge>
                  ))}
                  {!member.isActive && <StatusBadge active={false} />}
                  {member.phone && (
                    <a href={`tel:+91${member.phone}`} className="flex min-h-11 items-center gap-2 text-sm font-semibold text-bronze-dark">
                      <Phone className="size-4" /> {member.phone}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          )
        }
      </QueryView>
    </>
  )
}
