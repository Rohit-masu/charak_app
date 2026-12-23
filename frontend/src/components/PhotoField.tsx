import { Camera, Loader, RotateCw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { shrinkPhoto, uploadPhoto } from '@/lib/device'
import { cn } from '@/lib/utils'

interface Props {
  label: string
  photoId?: string
  onUploaded: (id: string) => void
  /** Lets the form wait until every upload has finished. */
  onBusy: (busy: boolean) => void
  error?: string
}

export function PhotoField({ label, photoId, onUploaded, onBusy, error }: Props) {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [waiting, setWaiting] = useState<Blob | null>(null)
  const latest = useRef(0)
  useEffect(() => () => void (latest.current = -1), [])

  async function send(prepare: () => Promise<Blob>) {
    const attempt = ++latest.current
    setBusy(true)
    onBusy(true)
    setProblem('')
    setWaiting(null)
    let blob: Blob | null = null
    try {
      blob = await prepare()
      const id = await uploadPhoto(blob)
      if (attempt === latest.current) onUploaded(id)
    } catch (reason) {
      if (attempt === latest.current) {
        setWaiting(blob)
        setProblem((reason as Error).message)
      }
    } finally {
      if (attempt === latest.current) setBusy(false)
      onBusy(false)
    }
  }

  const message = problem || error
  return (
    <div>
      <label
        className={cn(
          'relative grid aspect-[4/3] cursor-pointer place-items-center overflow-hidden rounded-xl border border-dashed border-sandstone bg-white text-center has-focus-visible:outline-2 has-focus-visible:outline-bronze-dark',
          message && 'border-danger',
        )}
      >
        {photoId && <img src={`/api/photos/${photoId}`} alt="" className="absolute inset-0 size-full object-cover" />}
        <span
          className={cn(
            'relative flex flex-col items-center gap-1 p-2 text-sm font-semibold',
            photoId && 'self-end justify-self-stretch bg-charcoal/75 text-ivory',
          )}
        >
          {busy ? <Loader className="size-5 animate-spin" /> : !photoId && <Camera className="size-5 text-bronze-dark" />}
          {busy ? 'Uploading…' : photoId ? `${label} · Change` : label}
        </span>
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          aria-label={`${label} photo`}
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (file) void send(() => shrinkPhoto(file))
          }}
        />
      </label>
      {message && (
        <p role="alert" className="mt-1 text-sm text-danger">
          {message}
        </p>
      )}
      {waiting && !busy && (
        <button
          type="button"
          className="mt-1 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-bronze-dark"
          onClick={() => void send(() => Promise.resolve(waiting))}
        >
          <RotateCw className="size-4" /> Upload {label.toLowerCase()} again
        </button>
      )}
    </div>
  )
}
