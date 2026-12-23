import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from './api'

/** Sends a change, then refreshes everything shown on screen and closes the dialog. */
export function useSave(path: string, method: 'POST' | 'PUT', onDone: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values: unknown) => api(path, method, values),
    onSuccess: async () => {
      // Screens not open now must not show old figures when they are opened again.
      queryClient.removeQueries({ type: 'inactive' })
      await queryClient.invalidateQueries()
      onDone()
    },
  })
}

/**
 * Identifies one submission, so sending it again after a lost connection is not applied twice.
 * Written out because crypto.randomUUID is missing when testing on a phone without HTTPS.
 */
export function newRequestId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6]! & 0x0f) | 0x40
  bytes[8] = (bytes[8]! & 0x3f) | 0x80
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
}
