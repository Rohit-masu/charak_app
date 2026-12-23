export class ApiError extends Error {
  constructor(
    /** 0 when the server could not be reached. */
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message)
  }
}

export async function api<T>(path: string, method: 'GET' | 'POST' | 'PUT' = 'GET', body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'OFFLINE', 'Could not connect. Check your internet connection and try again.')
  }
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const error = data?.error
    throw new ApiError(
      res.status,
      error?.code ?? 'UNKNOWN',
      error?.message ?? 'The server is not responding. Please try again.',
      error?.fields,
    )
  }
  return data as T
}

export const fieldErrors = (error: unknown) => (error instanceof ApiError ? error.fields : {})

/** A message for the whole form; empty when the problem is already shown beside a field. */
export function formError(error: unknown) {
  if (!error) return ''
  if (error instanceof ApiError) return Object.keys(error.fields).length ? '' : error.message
  return 'Something went wrong. Please try again.'
}
