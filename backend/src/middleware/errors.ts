import type { ErrorRequestHandler } from 'express'
import { ZodError } from 'zod'
import { ApiError, badRequest } from '../lib/errors.js'

function toApiError(error: unknown) {
  if (error instanceof ApiError) return error
  if (error instanceof ZodError) {
    const fields: Record<string, string> = {}
    for (const issue of error.issues) fields[issue.path.join('.') || 'form'] ??= issue.message
    return badRequest('Please check the highlighted fields.', fields)
  }
  // Malformed or oversized request bodies, reported by Express.
  const status = (error as { status?: unknown } | null)?.status
  if (typeof status === 'number' && status >= 400 && status < 500) {
    return new ApiError(status, 'BAD_REQUEST', 'The request could not be read.')
  }
  return null
}

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  const known = toApiError(error)
  if (!known) console.error(error)
  const { status, code, message, fields } =
    known ?? new ApiError(500, 'INTERNAL', 'Something went wrong. Please try again.')
  res.status(status).json({ error: { code, message, fields } })
}
