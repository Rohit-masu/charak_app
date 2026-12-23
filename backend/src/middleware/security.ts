import type { RequestHandler } from 'express'
import { config } from '../config.js'
import { forbidden } from '../lib/errors.js'

export const securityHeaders: RequestHandler = (_req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'same-origin',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
    'Cache-Control': 'no-store',
  })
  next()
}

/** Cookies are sent automatically, so requests that change data must come from our own pages. */
export const sameOriginOnly: RequestHandler = (req, _res, next) => {
  const reading = req.method === 'GET' || req.method === 'HEAD'
  if (!reading && req.headers.origin !== config.APP_ORIGIN) {
    throw forbidden('This request did not come from the application.')
  }
  next()
}
