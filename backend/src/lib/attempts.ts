/** Limits password guessing. In memory, which is enough for the single server process this runs as. */
const WINDOW_MS = 15 * 60 * 1000
const MAX_KEYS = 10_000
const attempts = new Map<string, { count: number; resetAt: number }>()

/** Counts an attempt before the password is checked, so parallel guesses cannot slip through. */
export function takeAttempt(key: string, limit: number) {
  const now = Date.now()
  const entry = attempts.get(key)
  if (entry && entry.resetAt > now) {
    if (entry.count >= limit) return false
    entry.count += 1
    return true
  }
  if (attempts.size >= MAX_KEYS) {
    for (const [k, v] of attempts) if (v.resetAt <= now) attempts.delete(k)
    const oldest = attempts.keys().next().value
    if (attempts.size >= MAX_KEYS && oldest !== undefined) attempts.delete(oldest)
  }
  attempts.set(key, { count: 1, resetAt: now + WINDOW_MS })
  return true
}

/** Gives back one attempt after a success. */
export function returnAttempt(key: string) {
  const entry = attempts.get(key)
  if (entry && entry.count > 0) entry.count -= 1
}

export const clearAttempts = (key: string) => attempts.delete(key)
