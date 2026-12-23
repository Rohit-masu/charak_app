import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, LocateFixed, MapPinOff } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { PhotoField } from '@/components/PhotoField'
import { PageHeader, QueryView } from '@/components/states'
import { Button } from '@/components/ui/button'
import { CheckRow, FormError, TextField } from '@/components/ui/field'
import { api, fieldErrors, formError } from '@/lib/api'
import type { Me } from '@/lib/auth'
import { getPosition } from '@/lib/device'
import { PHOTOS, useDoctor, type Doctor, type PhotoKind, type Point } from '@/lib/doctors'
import { newRequestId } from '@/lib/save'
import { NotFoundPage } from './NotFound'

type Photos = Partial<Record<PhotoKind, string>>
interface Draft {
  fields: Record<string, string>
  photos: Photos
  location: Point | null
  requestId: string
}

// Opening the camera can make a phone reload the page. The draft brings back what was typed, in this tab only.
const draftKey = (user: Me) => `doctor-draft:${user.id}`
function readDraft(user: Me): Draft | null {
  try {
    return JSON.parse(sessionStorage.getItem(draftKey(user)) ?? 'null') as Draft | null
  } catch {
    return null
  }
}

export function NewDoctorPage({ user }: { user: Me }) {
  return <DoctorForm user={user} back="/doctors" />
}

export function EditDoctorPage({ user }: { user: Me }) {
  const { id = '' } = useParams()
  const query = useDoctor(id)
  return (
    <QueryView query={query}>
      {({ doctor, can }) =>
        can.edit ? <DoctorForm user={user} doctor={doctor} back={`/doctors/${id}`} /> : <NotFoundPage />
      }
    </QueryView>
  )
}

function DoctorForm({ user, doctor, back }: { user: Me; doctor?: Doctor; back: string }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const form = useRef<HTMLFormElement>(null)
  const [draft] = useState(() => (doctor ? null : readDraft(user)))
  const [requestId] = useState(() => draft?.requestId ?? newRequestId())
  // The version first opened: saving is refused if someone else changed the doctor since.
  const [version] = useState(doctor?.version)
  const [photos, setPhotos] = useState<Photos>(draft?.photos ?? {})
  const [location, setLocation] = useState<Point | null>(doctor?.location ?? draft?.location ?? null)
  const [locating, setLocating] = useState(false)
  const [locationProblem, setLocationProblem] = useState('')
  const [uploads, setUploads] = useState(0)
  const [finished, setFinished] = useState(false)
  const saved = new Map(doctor?.photos.map((p) => [p.kind, p.id]))

  const values = () =>
    Object.fromEntries([...new FormData(form.current!)].filter(([, v]) => typeof v === 'string')) as Record<string, string>
  const keepDraft = () => {
    if (doctor || finished || !form.current) return
    try {
      sessionStorage.setItem(draftKey(user), JSON.stringify({ fields: values(), photos, location, requestId } satisfies Draft))
    } catch {
      // Private browsing can refuse storage; the form still works without a draft.
    }
  }
  useEffect(keepDraft, [photos, location])

  const save = useMutation({
    mutationFn: async (consent: boolean) => {
      const { consent: _box, ...fields } = values()
      if (doctor) {
        await api(`/doctors/${doctor.id}`, 'PUT', { ...fields, location, photos, version })
        return doctor.id
      }
      return (await api<{ id: string }>('/doctors', 'POST', { ...fields, location, photos, consent, requestId })).id
    },
    onSuccess: async (id) => {
      setFinished(true)
      sessionStorage.removeItem(draftKey(user))
      queryClient.removeQueries({ type: 'inactive' })
      await queryClient.invalidateQueries()
      navigate(`/doctors/${id}`, { replace: true })
    },
  })
  const errors = fieldErrors(save.error)

  async function locate() {
    setLocating(true)
    setLocationProblem('')
    try {
      const { lat, lng } = await getPosition()
      setLocation({ lat, lng })
    } catch (error) {
      setLocationProblem((error as Error).message)
    }
    setLocating(false)
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    save.mutate(new FormData(form.current!).get('consent') === 'on')
  }
  const value = (name: keyof Doctor & string) => {
    const stored = doctor ? doctor[name] : draft?.fields[name]
    return typeof stored === 'string' ? stored : ''
  }
  const photoCount = PHOTOS.filter(({ kind }) => photos[kind] ?? saved.get(kind)).length

  return (
    <>
      <Link to={back} className="mb-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-bronze-dark">
        <ArrowLeft className="size-4" /> Back
      </Link>
      <PageHeader
        title={doctor ? `Edit ${doctor.name}` : 'Add doctor'}
        text={
          !doctor
            ? 'Admin approves the doctor before visits can begin.'
            : doctor.status === 'REJECTED'
              ? `Rejected: ${doctor.rejectionReason}`
              : undefined
        }
      />
      <form ref={form} onSubmit={submit} onChange={keepDraft} className="max-w-2xl space-y-5" autoComplete="off">
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField label="Doctor name" name="name" defaultValue={value('name')} required error={errors.name} />
          <TextField label="Clinic name" name="clinicName" defaultValue={value('clinicName')} required error={errors.clinicName} />
          <TextField label="Mobile number" name="phone" type="tel" inputMode="tel" defaultValue={value('phone')} required error={errors.phone} />
          <TextField label="WhatsApp number (optional)" name="whatsapp" type="tel" inputMode="tel" defaultValue={value('whatsapp')} error={errors.whatsapp} />
          <TextField label="Speciality (optional)" name="speciality" defaultValue={value('speciality')} error={errors.speciality} />
          <TextField label="Email (optional)" name="email" type="email" defaultValue={value('email')} error={errors.email} />
          <TextField label="Area (optional)" name="area" defaultValue={value('area')} error={errors.area} />
          <TextField label="City" name="city" defaultValue={value('city')} required error={errors.city} />
          <TextField label="Pincode (optional)" name="pincode" inputMode="numeric" defaultValue={value('pincode')} error={errors.pincode} />
          <TextField label="Address (optional)" name="address" defaultValue={value('address')} error={errors.address} />
        </div>

        <section aria-label="Clinic location">
          <h2 className="mb-2 text-lg font-medium">Clinic location</h2>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={() => void locate()} disabled={locating}>
              <LocateFixed /> {locating ? 'Finding…' : location ? 'Use my location again' : 'Use my location'}
            </Button>
            {location && (
              <Button variant="ghost" onClick={() => setLocation(null)}>
                <MapPinOff /> Remove
              </Button>
            )}
          </div>
          <p className="mt-2 text-sm text-muted">
            {location
              ? `Saved: ${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}`
              : 'Not set. You can save without it, but visits cannot be compared with the clinic.'}
          </p>
          {locationProblem && <p role="alert" className="mt-1 text-sm text-danger">{locationProblem}</p>}
        </section>

        <section aria-label="Photos">
          <h2 className="text-lg font-medium">Photos</h2>
          <p className="mb-2 text-sm text-muted">All 4 are required. {photoCount} of 4 added.</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {PHOTOS.map(({ kind, label }) => (
              <PhotoField
                key={kind}
                label={label}
                photoId={photos[kind] ?? saved.get(kind)}
                onUploaded={(id) => setPhotos((now) => ({ ...now, [kind]: id }))}
                onBusy={(busy) => setUploads((n) => n + (busy ? 1 : -1))}
                error={errors[`photos.${kind}`]}
              />
            ))}
          </div>
        </section>

        {!doctor && (
          <div>
            <CheckRow name="consent" label="The doctor agreed to photos and location being stored." required />
            {errors.consent && <p className="px-3 text-sm text-danger">{errors.consent}</p>}
          </div>
        )}
        <FormError
          message={
            formError(save.error) || (save.isError ? 'Not saved yet. Please check the highlighted fields.' : '')
          }
        />
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button type="submit" disabled={save.isPending || uploads > 0 || photoCount < PHOTOS.length}>
            {save.isPending
              ? 'Saving…'
              : uploads > 0
                ? 'Waiting for photos…'
                : doctor
                  ? doctor.status === 'REJECTED' && doctor.assignedMr.id === user.id
                    ? 'Send again for approval'
                    : 'Save changes'
                  : 'Send for approval'}
          </Button>
          {photoCount < PHOTOS.length && <p className="self-center text-sm text-muted">Add all 4 photos to continue.</p>}
        </div>
      </form>
    </>
  )
}
