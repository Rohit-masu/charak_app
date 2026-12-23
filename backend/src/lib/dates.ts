import { z } from 'zod'

const DAY_MS = 24 * 60 * 60 * 1000

/** Today's calendar date in India, as midnight UTC, which is how date-only columns are read. */
export function today() {
  const india = new Date(Date.now() + 5.5 * 60 * 60 * 1000)
  return new Date(india.toISOString().slice(0, 10))
}

export const addDays = (date: Date, days: number) => new Date(date.getTime() + days * DAY_MS)
export const daysBetween = (from: Date, to: Date) => Math.round((to.getTime() - from.getTime()) / DAY_MS)
export const toDateString = (date: Date) => date.toISOString().slice(0, 10)

/** The moment a calendar date begins in India. */
export const startOfDayInIndia = (date: Date) => new Date(date.getTime() - 5.5 * 60 * 60 * 1000)

export const dateSchema = z.iso
  .date('Enter a valid date.')
  .refine((value) => value >= '2000-01-01' && value <= '2100-12-31', 'Enter a valid date.')
  .transform((value) => new Date(value))
