import { ArrowLeft, Check, MapPin, MapPinCheck, Pencil, Phone, UserCog, X } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Pager } from '@/components/Pager'
import { Badge, EmptyState, PageHeader, QueryView } from '@/components/states'
import { Button, buttonVariants } from '@/components/ui/button'
import { Dialog, DialogActions } from '@/components/ui/dialog'
import { FormError, SelectField, TextField } from '@/components/ui/field'
import { fieldErrors, formError } from '@/lib/api'
import { can as allowed, type Me } from '@/lib/auth'
import { getPosition } from '@/lib/device'
import { mapLink, OUTCOME_LABEL, PHOTOS, todayInIndia, useDoctor, useMrs, useVisits, type Doctor } from '@/lib/doctors'
import { showTime } from '@/lib/products'
import { newRequestId, useSave } from '@/lib/save'
import { DoctorStatusBadge } from './Doctors'
import { VisitList } from './Visits'

type Action = 'approve' | 'reject' | 'reassign' | 'checkin'

export function DoctorDetailPage({ user }: { user: Me }) {
  const { id = '' } = useParams()
  const query = useDoctor(id)
  const [action, setAction] = useState<Action | null>(null)
  const [photo, setPhoto] = useState<{ id: string; label: string } | null>(null)
  const close = () => setAction(null)
  const seesVisits = allowed(user, 'visits.own') || allowed(user, 'visits.team') || allowed(user, 'visits.view')

  return (
    <>
      <Link to="/doctors" className="mb-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-bronze-dark">
        <ArrowLeft className="size-4" /> Doctors
      </Link>
      <QueryView query={query}>
        {({ doctor, can }) => (
          <>
            <PageHeader
              title={doctor.name}
              text={[doctor.clinicName, doctor.speciality].filter(Boolean).join(' · ')}
              action={
                <div className="flex flex-wrap gap-2">
                  {can.checkIn && (
                    <Button onClick={() => setAction('checkin')}>
                      <MapPinCheck /> Check in
                    </Button>
                  )}
                  {can.decide && (
                    <>
                      <Button onClick={() => setAction('approve')}>
                        <Check /> Approve
                      </Button>
                      <Button variant="outline" onClick={() => setAction('reject')}>
                        <X /> Reject
                      </Button>
                    </>
                  )}
                  {can.edit && (
                    <Link to={`/doctors/${id}/edit`} className={buttonVariants({ variant: 'outline' })}>
                      <Pencil /> {doctor.status === 'REJECTED' ? 'Correct' : 'Edit'}
                    </Link>
                  )}
                  {can.reassign && (
                    <Button variant="outline" onClick={() => setAction('reassign')}>
                      <UserCog /> Change MR
                    </Button>
                  )}
                </div>
              }
            />
            <div className="mb-6 flex flex-wrap items-center gap-2">
              <DoctorStatusBadge status={doctor.status} />
              <Badge tone={doctor.assignedMr.isActive ? 'neutral' : 'danger'}>
                MR: {doctor.assignedMr.fullName}
                {!doctor.assignedMr.isActive && ' (inactive)'}
              </Badge>
            </div>
            {doctor.rejectionReason && (
              <p className="mb-6 rounded-lg border border-danger/30 bg-danger/5 px-4 py-3 text-sm">
                <strong className="text-danger">Rejected:</strong> {doctor.rejectionReason}
              </p>
            )}

            <section aria-label="Photos" className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {PHOTOS.map(({ kind, label }) => {
                const found = doctor.photos.find((p) => p.kind === kind)
                return (
                  found && (
                    <button key={kind} type="button" onClick={() => setPhoto({ id: found.id, label })} className="text-left">
                      <img
                        src={`/api/photos/${found.id}`}
                        alt={`${label} photo`}
                        loading="lazy"
                        className="aspect-[4/3] w-full rounded-xl border border-sandstone bg-sand object-cover"
                      />
                      <span className="mt-1 block text-sm text-muted">{label}</span>
                    </button>
                  )
                )
              })}
            </section>

            <dl className="mb-10 grid gap-x-6 gap-y-4 rounded-xl border border-sandstone bg-paper p-5 sm:grid-cols-2">
              <Detail label="Mobile">
                <PhoneLink number={doctor.phone} />
              </Detail>
              {doctor.whatsapp && <Detail label="WhatsApp">{doctor.whatsapp}</Detail>}
              {doctor.email && <Detail label="Email">{doctor.email}</Detail>}
              <Detail label="Address">
                {[doctor.address, doctor.area, doctor.city, doctor.pincode].filter(Boolean).join(', ')}
              </Detail>
              <Detail label="Location">
                {doctor.location ? (
                  <a href={mapLink(doctor.location)} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 font-semibold text-bronze-dark">
                    <MapPin className="size-4" /> Open map
                  </a>
                ) : (
                  'Not set'
                )}
              </Detail>
              <Detail label="Added">
                {doctor.createdBy.fullName}, {showTime(doctor.createdAt)}
              </Detail>
              {doctor.decidedBy && doctor.decidedAt && (
                <Detail label={doctor.status === 'REJECTED' ? 'Rejected by' : 'Approved by'}>
                  {doctor.decidedBy.fullName}, {showTime(doctor.decidedAt)}
                </Detail>
              )}
              <Detail label="Consent recorded">{showTime(doctor.consentAt)}</Detail>
            </dl>

            {seesVisits && <DoctorVisits doctorId={id} />}

            {action === 'approve' && <DecisionForm doctor={doctor} decision="APPROVED" onClose={close} />}
            {action === 'reject' && <DecisionForm doctor={doctor} decision="REJECTED" onClose={close} />}
            {action === 'reassign' && <ReassignForm doctor={doctor} onClose={close} />}
            {action === 'checkin' && <CheckInForm doctor={doctor} onClose={close} />}
            {photo && (
              <Dialog title={photo.label} onClose={() => setPhoto(null)}>
                <img src={`/api/photos/${photo.id}`} alt={`${photo.label} photo`} className="w-full rounded-lg" />
              </Dialog>
            )}
          </>
        )}
      </QueryView>
    </>
  )
}

const Detail = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="min-w-0">
    <dt className="text-xs text-muted">{label}</dt>
    <dd className="break-words">{children}</dd>
  </div>
)

const PhoneLink = ({ number }: { number: string }) => (
  <a href={`tel:+91${number}`} className="inline-flex min-h-11 items-center gap-2 font-semibold text-bronze-dark">
    <Phone className="size-4" /> {number}
  </a>
)

function DoctorVisits({ doctorId }: { doctorId: string }) {
  const [page, setPage] = useState(1)
  const query = useVisits({ doctorId, page })
  return (
    <section aria-label="Visits">
      <h2 className="mb-3 text-lg font-medium">Visits</h2>
      <QueryView query={query}>
        {({ visits, total, pageSize }) =>
          visits.length === 0 ? (
            <EmptyState title="No visits yet" />
          ) : (
            <>
              <VisitList visits={visits} showDoctor={false} />
              <Pager page={page} total={total} pageSize={pageSize} onPage={setPage} />
            </>
          )
        }
      </QueryView>
    </section>
  )
}

function DecisionForm({ doctor, decision, onClose }: { doctor: Doctor; decision: 'APPROVED' | 'REJECTED'; onClose: () => void }) {
  // The version the person is looking at, even if the page refreshes behind the dialog.
  const [version] = useState(doctor.version)
  const save = useSave(`/doctors/${doctor.id}/decision`, 'POST', onClose)
  const reject = decision === 'REJECTED'
  return (
    <Dialog
      title={`${reject ? 'Reject' : 'Approve'} ${doctor.name}?`}
      description={reject ? 'The MR sees the reason and can correct the details.' : 'The MR can then record visits.'}
      onClose={onClose}
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault()
          save.mutate({ decision, version, ...Object.fromEntries(new FormData(event.currentTarget)) })
        }}
      >
        <FormError message={formError(save.error)} />
        {reject && <TextField label="Reason" name="reason" required maxLength={300} error={fieldErrors(save.error).reason} />}
        <DialogActions onCancel={onClose} pending={save.isPending} submitLabel={reject ? 'Reject' : 'Approve'} danger={reject} />
      </form>
    </Dialog>
  )
}

function ReassignForm({ doctor, onClose }: { doctor: Doctor; onClose: () => void }) {
  const [version] = useState(doctor.version)
  const mrs = useMrs(true)
  const save = useSave(`/doctors/${doctor.id}/mr`, 'PUT', onClose)
  return (
    <Dialog
      title={`Change MR of ${doctor.name}`}
      description="The new MR sees the doctor. Earlier visits stay with the MR who made them."
      onClose={onClose}
    >
      <QueryView query={mrs}>
        {(list) => (
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault()
              save.mutate({ version, mrId: new FormData(event.currentTarget).get('mrId') })
            }}
          >
            <FormError message={formError(save.error) || fieldErrors(save.error).mrId || ''} />
            <SelectField
              label="MR"
              name="mrId"
              defaultValue={doctor.assignedMr.id}
              options={list.filter((m) => m.isActive || m.id === doctor.assignedMr.id).map((m) => [m.id, m.fullName])}
            />
            <DialogActions onCancel={onClose} pending={save.isPending} submitLabel="Change MR" />
          </form>
        )}
      </QueryView>
    </Dialog>
  )
}

function CheckInForm({ doctor, onClose }: { doctor: Doctor; onClose: () => void }) {
  const [requestId] = useState(newRequestId)
  const [location, setLocation] = useState<Awaited<ReturnType<typeof getPosition>> | null>(null)
  const [problem, setProblem] = useState('')
  const save = useSave('/visits', 'POST', onClose)
  const errors = fieldErrors(save.error)

  const locate = useCallback(() => {
    setProblem('')
    getPosition().then(setLocation, (error: Error) => setProblem(error.message))
  }, [])
  useEffect(locate, [locate])

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    save.mutate({ ...Object.fromEntries(new FormData(event.currentTarget)), doctorId: doctor.id, location, requestId })
  }

  return (
    <Dialog title={`Check in at ${doctor.name}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" autoComplete="off">
        <FormError message={formError(save.error) || errors.location || ''} />
        <div role="status" className="rounded-lg bg-sand px-3 py-2 text-sm">
          {location ? (
            `Location found, accurate to about ${Math.round(location.accuracyM)} m.`
          ) : problem ? (
            <>
              <p className="text-danger">{problem}</p>
              <Button variant="outline" className="mt-2" onClick={locate}>
                Try again
              </Button>
            </>
          ) : (
            'Finding your location…'
          )}
        </div>
        <SelectField label="What happened" name="outcome" options={Object.entries(OUTCOME_LABEL)} />
        <TextField label="Notes (optional)" name="notes" maxLength={1000} error={errors.notes} />
        <TextField label="Next visit (optional)" name="nextVisitDate" type="date" min={todayInIndia()} error={errors.nextVisitDate} />
        <DialogActions onCancel={onClose} pending={save.isPending} disabled={!location} submitLabel="Check in" />
      </form>
    </Dialog>
  )
}
