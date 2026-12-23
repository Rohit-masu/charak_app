export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message)
  }
}

export const badRequest = (message: string, fields?: Record<string, string>) =>
  new ApiError(400, 'VALIDATION', message, fields)
export const unauthorized = (message = 'Please log in.') => new ApiError(401, 'UNAUTHENTICATED', message)
export const forbidden = (message = 'You do not have permission to do this.') =>
  new ApiError(403, 'FORBIDDEN', message)
export const notFound = (message = 'Not found.') => new ApiError(404, 'NOT_FOUND', message)
export const conflict = (message: string, fields?: Record<string, string>) =>
  new ApiError(409, 'CONFLICT', message, fields)
export const tooManyAttempts = () =>
  new ApiError(429, 'TOO_MANY_ATTEMPTS', 'Too many failed attempts. Please try again in 15 minutes.')
