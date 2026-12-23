import { ChevronRight, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Pager } from '@/components/Pager'
import { Badge, EmptyState, PageHeader, QueryView } from '@/components/states'
import { buttonVariants } from '@/components/ui/button'
import { Filter, Input } from '@/components/ui/field'
import { can, type Me } from '@/lib/auth'
import { STATUS_LABEL, useDebounced, useDoctors, useMrs, type DoctorStatus } from '@/lib/doctors'

export const DoctorStatusBadge = ({ status }: { status: DoctorStatus }) => (
  <Badge tone={status === 'APPROVED' ? 'success' : status === 'REJECTED' ? 'danger' : 'neutral'}>{STATUS_LABEL[status]}</Badge>
)

export function DoctorsPage({ user }: { user: Me }) {
  const [params] = useSearchParams()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState(params.get('status') ?? '')
  const [mrId, setMrId] = useState('')
  const [page, setPage] = useState(1)
  const supervises = can(user, 'doctors.manage') || can(user, 'doctors.team')
  const seesAllStatuses = can(user, 'doctors.manage') || can(user, 'doctors.own')
  const mrs = useMrs(supervises)
  const query = useDoctors({ search: useDebounced(search), status, mrId, page })
  const change = (set: (value: string) => void) => (value: string) => {
    set(value)
    setPage(1)
  }

  return (
    <>
      <PageHeader
        title="Doctors"
        action={
          can(user, 'doctors.own') && (
            <Link to="/doctors/new" className={buttonVariants()}>
              <Plus /> Add doctor
            </Link>
          )
        }
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_auto_auto]">
        <Input type="search" aria-label="Search doctors" placeholder="Search name, clinic, phone or place" value={search} onChange={(e) => change(setSearch)(e.target.value)} />
        {seesAllStatuses && (
          <Filter label="Status" all="Any status" value={status} onChange={change(setStatus)} options={Object.entries(STATUS_LABEL)} />
        )}
        {supervises && (
          <Filter label="MR" all="All MRs" value={mrId} onChange={change(setMrId)} options={(mrs.data ?? []).map((m) => [m.id, m.fullName])} />
        )}
      </div>
      <QueryView query={query}>
        {({ doctors, total, pageSize }) =>
          doctors.length === 0 ? (
            <EmptyState
              title={search || status || mrId ? 'No doctors found' : 'No doctors yet'}
              text={search || status || mrId ? 'Try a different search or filter.' : undefined}
            />
          ) : (
            <>
              <ul className="divide-y divide-sandstone rounded-xl border border-sandstone bg-paper">
                {doctors.map((d) => (
                  <li key={d.id}>
                    <Link to={`/doctors/${d.id}`} className="flex items-center gap-3 p-4 hover:bg-sand">
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold break-words">{d.name}</span>
                        <span className="block text-sm break-words text-muted">
                          {[d.clinicName, d.area, d.city].filter(Boolean).join(', ')}
                        </span>
                        <span className="mt-1.5 flex flex-wrap gap-1.5">
                          <DoctorStatusBadge status={d.status} />
                          {supervises && <Badge tone={d.assignedMr.isActive ? 'neutral' : 'danger'}>{d.assignedMr.fullName}</Badge>}
                        </span>
                      </span>
                      <ChevronRight className="size-4 shrink-0 text-muted" />
                    </Link>
                  </li>
                ))}
              </ul>
              <Pager page={page} total={total} pageSize={pageSize} onPage={setPage} />
            </>
          )
        }
      </QueryView>
    </>
  )
}
