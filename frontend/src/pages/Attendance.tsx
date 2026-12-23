import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MapPin, Play, Square } from 'lucide-react'
import { useState } from 'react'
import { Pager } from '@/components/Pager'
import { Badge, EmptyState, PageHeader, QueryView } from '@/components/states'
import { Button } from '@/components/ui/button'
import { FormError, TextField } from '@/components/ui/field'
import { api, formError } from '@/lib/api'
import { can, type Me } from '@/lib/auth'
import { getPosition } from '@/lib/device'
import { todayInIndia } from '@/lib/doctors'
import { showDate } from '@/lib/products'
import { hoursText, mapLink, queryOf, type AttendanceDay } from '@/lib/sales'

const clock = new Intl.DateTimeFormat('en-IN', { timeStyle: 'short', timeZone: 'Asia/Kolkata' })
const timeOf = (value: string) => clock.format(new Date(value))

export function AttendancePage({ user }: { user: Me }) {
  const supervises = can(user, 'attendance.team') || can(user, 'attendance.view')
  return (
    <>
      <PageHeader title="Attendance" text="Start your day when you begin field work, and end it when you finish." />
      {can(user, 'attendance.own') && <MyDay />}
      {supervises && <DayBoard />}
      {can(user, 'attendance.own') && <MyHistory userId={user.id} />}
    </>
  )
}

/** Start and end of the day, with the place, for MRs on a phone. */
export function MyDay({ compact }: { compact?: boolean }) {
  const queryClient = useQueryClient()
  const today = useQuery({
    queryKey: ['attendance', 'today'],
    queryFn: () => api<{ day: string; attendance: AttendanceDay | null }>('/attendance/today'),
  })
  const [locating, setLocating] = useState(false)
  const mark = useMutation({
    mutationFn: async (action: 'start' | 'end') => {
      setLocating(true)
      try {
        const location = await getPosition()
        return await api(`/attendance/${action}`, 'POST', { location })
      } finally {
        setLocating(false)
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['attendance'] }),
  })
  const record = today.data?.attendance
  const busy = mark.isPending || locating

  return (
    <section aria-label="My day" className={compact ? 'mb-8' : 'mb-8 rounded-2xl border border-sandstone bg-paper p-5'}>
      <QueryView query={today}>
        {({ day }) => (
          <div className={compact ? 'rounded-xl border border-sandstone bg-paper p-4' : ''}>
            <p className="text-sm text-muted">{showDate(day)}</p>
            {!record ? (
              <>
                <p className="mt-1 text-lg font-medium">Your day has not started.</p>
                <Button className="mt-4 w-full sm:w-auto" disabled={busy} onClick={() => mark.mutate('start')}>
                  <Play /> {locating ? 'Finding your location…' : mark.isPending ? 'Please wait…' : 'Start my day'}
                </Button>
              </>
            ) : !record.endAt ? (
              <>
                <p className="mt-1 text-lg font-medium">
                  Started at {timeOf(record.startAt)} <Badge tone="success">Working</Badge>
                </p>
                <Button variant="outline" className="mt-4 w-full sm:w-auto" disabled={busy} onClick={() => mark.mutate('end')}>
                  <Square /> {locating ? 'Finding your location…' : mark.isPending ? 'Please wait…' : 'End my day'}
                </Button>
              </>
            ) : (
              <p className="mt-1 text-lg font-medium">
                {timeOf(record.startAt)} – {timeOf(record.endAt)} <span className="text-muted">· {hoursText(record.minutes)}</span>
              </p>
            )}
            <p className="mt-2 text-xs text-muted">Your location is saved only when you start and end the day.</p>
            <div className="mt-3">
              <FormError message={mark.error instanceof Error && !('status' in mark.error) ? mark.error.message : formError(mark.error)} />
            </div>
          </div>
        )}
      </QueryView>
    </section>
  )
}

function DayBoard() {
  const [day, setDay] = useState(todayInIndia())
  const query = useQuery({
    queryKey: ['attendance', 'day', day],
    queryFn: () =>
      api<{ day: string; isToday: boolean; attendance: AttendanceDay[]; notStarted: { id: string; fullName: string }[] }>(
        `/attendance/day${queryOf({ day })}`,
      ),
  })
  return (
    <section aria-label="Team attendance" className="mb-8">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-lg font-medium">Team attendance</h2>
        <div className="w-44">
          <TextField label="Day" type="date" value={day} max={todayInIndia()} onChange={(e) => setDay(e.target.value || todayInIndia())} />
        </div>
      </div>
      <QueryView query={query}>
        {({ attendance, notStarted, isToday }) => (
          <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
            {attendance.length === 0 ? (
              <EmptyState title="Nobody started their day" />
            ) : (
              <ul className="divide-y divide-sandstone rounded-xl border border-sandstone bg-paper">
                {attendance.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 p-4 text-sm">
                    <span className="min-w-36 flex-1 font-semibold">{a.user?.fullName}</span>
                    <a href={mapLink(a.start)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 tabular-nums hover:underline">
                      <MapPin className="size-3.5 text-bronze-dark" /> {timeOf(a.startAt)}
                    </a>
                    <span className="text-muted">to</span>
                    {a.endAt && a.end ? (
                      <a href={mapLink(a.end)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 tabular-nums hover:underline">
                        <MapPin className="size-3.5 text-bronze-dark" /> {timeOf(a.endAt)}
                      </a>
                    ) : (
                      <Badge tone="success">{isToday ? 'Working' : 'Not ended'}</Badge>
                    )}
                    <span className="w-24 text-right text-muted">{a.endAt ? hoursText(a.minutes) : ''}</span>
                  </li>
                ))}
              </ul>
            )}
            <aside className="self-start rounded-xl border border-sandstone bg-paper p-4 text-sm">
              <p className="font-semibold">Not started ({notStarted.length})</p>
              {notStarted.length === 0 ? (
                <p className="mt-1 text-muted">Everyone has started.</p>
              ) : (
                <ul className="mt-2 space-y-1 text-muted">
                  {notStarted.map((p) => (
                    <li key={p.id}>{p.fullName}</li>
                  ))}
                </ul>
              )}
            </aside>
          </div>
        )}
      </QueryView>
    </section>
  )
}

function MyHistory({ userId }: { userId: string }) {
  const [page, setPage] = useState(1)
  const query = useQuery({
    queryKey: ['attendance', 'mine', userId, page],
    queryFn: () => api<{ attendance: AttendanceDay[]; total: number; pageSize: number }>(`/attendance${queryOf({ userId, page })}`),
  })
  return (
    <section aria-label="My attendance">
      <h2 className="mb-3 text-lg font-medium">My past days</h2>
      <QueryView query={query}>
        {({ attendance, total, pageSize }) => {
          const mine = attendance
          return mine.length === 0 ? (
            <EmptyState title="No days yet" />
          ) : (
            <>
              <ul className="divide-y divide-sandstone rounded-xl border border-sandstone bg-paper">
                {mine.map((a) => (
                  <li key={a.id} className="flex justify-between gap-3 p-4 text-sm">
                    <span className="font-semibold">{showDate(a.day)}</span>
                    <span className="text-muted tabular-nums">
                      {timeOf(a.startAt)} – {a.endAt ? timeOf(a.endAt) : '…'} · {hoursText(a.minutes)}
                    </span>
                  </li>
                ))}
              </ul>
              <Pager page={page} total={total} pageSize={pageSize} onPage={setPage} />
            </>
          )
        }}
      </QueryView>
    </section>
  )
}

