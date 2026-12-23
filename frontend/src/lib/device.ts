import { ApiError } from './api'

const MAX_SIDE = 1280
const TARGET_BYTES = 300_000

async function readImage(file: File) {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    return image
  } catch {
    throw new Error('This photo could not be read. Please choose another one.')
  } finally {
    // The decoded picture stays usable after its address is released.
    URL.revokeObjectURL(url)
  }
}

/** Makes a small JPEG. Drawing it again also removes hidden camera data such as location. */
export async function shrinkPhoto(file: File): Promise<Blob> {
  const image = await readImage(file)
  const scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
  const context = canvas.getContext('2d')
  if (!context) throw new Error('This phone could not prepare the photo.')
  // JPEG has no transparency; without this, transparent areas turn black.
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  let blob: Blob | null = null
  for (const quality of [0.8, 0.65, 0.5, 0.35]) {
    blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', quality))
    if (blob && blob.size <= TARGET_BYTES) break
  }
  if (!blob) throw new Error('This phone could not prepare the photo.')
  return blob
}

export async function uploadPhoto(blob: Blob): Promise<string> {
  let res: Response
  try {
    res = await fetch('/api/photos', { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: blob })
  } catch {
    throw new ApiError(0, 'OFFLINE', 'Not uploaded. Check your internet connection.')
  }
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    throw new ApiError(res.status, data?.error?.code ?? 'UNKNOWN', data?.error?.message ?? 'Not uploaded. Please try again.')
  }
  return data.id
}

export function getPosition(): Promise<{ lat: number; lng: number; accuracyM: number }> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator) || !window.isSecureContext) {
      reject(new Error('Location is not available in this browser.'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude, accuracyM: coords.accuracy }),
      (error) =>
        reject(
          new Error(
            error.code === error.PERMISSION_DENIED
              ? 'Location is blocked. Allow location for this site in your browser settings, then try again.'
              : 'Your location could not be found. Turn on GPS, move to an open area and try again.',
          ),
        ),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 },
    )
  })
}
