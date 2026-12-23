import { z } from 'zod'
import { notFound } from './errors.js'

/** An id from the address. Anything malformed is simply not found. */
export function parseId(value: unknown, message: string) {
  const id = z.uuid().safeParse(value)
  if (!id.success) throw notFound(message)
  return id.data
}

/** A 10-digit Indian mobile number; spaces and dashes are ignored. */
export const phoneSchema = z
  .string()
  .transform((value) => value.replace(/[\s-]/g, ''))
  .refine((value) => /^[6-9]\d{9}$/.test(value), 'Enter a valid 10-digit mobile number.')

export const optionalPhone = z.union([z.string().trim().length(0).transform(() => null), phoneSchema], {
  error: 'Enter a valid 10-digit mobile number.',
})

/** Optional text: empty input is stored as null. */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use at most ${max} characters.`)
    .transform((value) => value || null)

/** Money stays text until PostgreSQL stores it exactly; it never becomes a floating-point number. */
export const moneySchema = z
  .string()
  .trim()
  .regex(/^\d{1,8}(\.\d{1,2})?$/, 'Enter an amount such as 120 or 120.50.')

export const optionalMoney = z.union([z.literal('').transform(() => null), moneySchema], {
  error: 'Enter an amount such as 120 or 120.50.',
})

/** Accepts a number, or the text of a form field. An empty field is not zero. */
export const wholeNumber = (min: number, max: number) =>
  z
    .union([z.number(), z.string().trim().regex(/^-?\d{1,9}$/).transform(Number)], { error: 'Enter a whole number.' })
    .pipe(
      z
        .number()
        .int('Enter a whole number.')
        .min(min, `Enter ${min} or more.`)
        .max(max, `Enter ${max} or less.`),
    )
