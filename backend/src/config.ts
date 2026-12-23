import { z } from 'zod'

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().min(1),
  PORT: z.coerce.number().int().positive().default(4000),
  APP_ORIGIN: z.url().transform((value) => new URL(value).origin),
  SESSION_DAYS: z.coerce.number().positive().default(7),
  // Private folder for uploaded photos. Never serve it directly; back it up with the database.
  UPLOAD_DIR: z.string().min(1).default('uploads'),
  // Number of reverse proxies in front of the server. Needed for correct client IPs.
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
})

const parsed = schema.safeParse(process.env)
if (!parsed.success) {
  console.error('Invalid environment settings. Check backend/.env\n' + z.prettifyError(parsed.error))
  process.exit(1)
}

export const config = parsed.data
export const isProduction = config.NODE_ENV === 'production'
