import { MapPin } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Pager } from '@/components/Pager'
import { Badge, EmptyState, PageHeader, QueryView } from '@/components/states'
import { Filter, TextField } from '@/components/ui/field'
import { can, type Me } from '@/lib/auth'
import { mapLink, OUTCOME_LABEL, useMrs, useVisits, type Visit } from '@/lib/doctors'
import { showDate, showTime } from '@/lib/products'

export function VisitsPage({ user }: { user: Me }) {
  const supervises = can(user, 'visits.team') || can(user, 'visits.view')
  const [mrId, setMrId] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const mrs = useMrs(supervises)
  const query = useVisits({ mrId, from, to, page })
  const change = (set: (value: string) => void) => (value: string) => {
    set(value)
    setPage(1)
  }

  return (
    <>
      <PageHeader title="Visits" text={supervises ? undefined : 'To record a visit, open the doctor and check in.'} />
      <div className="mb-4 grid grid-cols-2 items-end gap-3 sm:grid-cols-[auto_auto_1fr]">
        <TextField label="From" type="date" value={from} onChange={(e) => change(setFrom)(e.target.value)} />
        <TextField label="To" type="date" value={to} onChange={(e) => change(setTo)(e.target.value)} />
        {supervises && (
          <div className="col-span-2 grid sm:col-span-1 sm:justify-start">
            <Filter label="MR" all="All MRs" value={mrId} onChange={change(setMrId)} options={(mrs.data ?? []).map((m) => [m.id, m.fullName])} />
          </div>
        )}
      </div>
      <QueryView query={query}>
        {({ visits, total, pageSize }) =>
          visits.length === 0 ? (
            <EmptyState title="No visits found" />
          ) : (
            <>
              <p className="mb-2 text-sm text-muted">
                {total} {total === 1 ? 'visit' : 'visits'}
              </p>
              <VisitList visits={visits} showDoctor />
              <Pager page={page} total={total} pageSize={pageSize} onPage={setPage} />
            </>
          )
        }
      </QueryView>
    </>
  )
}

export function VisitList({ visits, showDoctor }: { visits: Visit[]; showDoctor: boolean }) {
  return (
    <ul className="divide-y divide-sandstone rounded-xl border border-sandstone bg-paper">
      {visits.map((visit) => (
        <li key={visit.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-start">
          <div className="min-w-0 flex-1">
            {showDoctor && (
              <p className="font-semibold break-words">
                {visit.doctor.canOpen ? (
                  <Link to={`/doctors/${visit.doctor.id}`} className="underline decoration-sandstone underline-offset-4 hover:decoration-bronze-dark">
                    {visit.doctor.name}
                  </Link>
                ) : (
                  visit.doctor.name
                )}{' '}
                <span className="font-normal text-muted">{visit.doctor.clinicName}</span>
              </p>
            )}
            <p className="text-sm text-muted">
              {showTime(visit.checkinAt)} · {visit.mr.fullName}
            </p>
            {visit.notes && <p className="mt-1 text-sm break-words whitespace-pre-line">{visit.notes}</p>}
            {visit.nextVisitDate && <p className="mt-1 text-sm">Next visit: {showDate(visit.nextVisitDate)}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone={visit.outcome === 'NOT_AVAILABLE' ? 'neutral' : 'success'}>{OUTCOME_LABEL[visit.outcome]}</Badge>
            {visit.isFar && <Badge tone="danger">{formatDistance(visit.distanceM ?? 0)} from clinic</Badge>}
            <a href={mapLink(visit.location)} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1 px-2 text-sm font-semibold text-bronze-dark">
              <MapPin className="size-4" /> Map
            </a>
          </div>
        </li>
      ))}
    </ul>
  )
}

const formatDistance = (metres: number) => (metres < 1000 ? `${metres} m` : `${(metres / 1000).toFixed(1)} km`)
