import express from 'express'
import { config } from './config.js'
import { db } from './db.js'
import { notFound } from './lib/errors.js'
import { loadActor } from './middleware/auth.js'
import { errorHandler } from './middleware/errors.js'
import { sameOriginOnly, securityHeaders } from './middleware/security.js'
import { authRouter } from './modules/auth.js'
import { doctorsRouter } from './modules/doctors.js'
import { employeesRouter } from './modules/employees.js'
import { photosRouter } from './modules/photos.js'
import { productsRouter } from './modules/products.js'
import { rolesRouter } from './modules/roles.js'
import { stockRouter } from './modules/stock.js'
import { teamsRouter } from './modules/teams.js'
import { visitsRouter } from './modules/visits.js'
import { attendanceRouter } from './modules/attendance.js'
import { ordersRouter, paymentsRouter } from './modules/orders.js'
import { reportsRouter } from './modules/reports.js'
import { targetsRouter } from './modules/targets.js'
import { tasksRouter } from './modules/tasks.js'
import { publicRouter, websiteRouter } from './modules/website.js'
import { invoicesRouter } from './modules/invoices.js'

export const app = express()
app.disable('x-powered-by')
app.set('trust proxy', config.TRUST_PROXY)

app.use(securityHeaders)
app.get('/api/health', async (_req, res) => {
  await db.$queryRaw`SELECT 1`
  res.json({ ok: true })
})
// Read by the public website from another address: no login, read only, nothing private.
app.use('/api/public', (req, _res, next) => (req.method === 'GET' || req.method === 'HEAD' ? next() : next(notFound())), publicRouter)
app.use('/api', sameOriginOnly, express.json({ limit: '100kb' }), loadActor)
app.use('/api/auth', authRouter)
app.use('/api/employees', employeesRouter)
app.use('/api/roles', rolesRouter)
app.use('/api/teams', teamsRouter)
app.use('/api/products', productsRouter)
app.use('/api/stock', stockRouter)
app.use('/api/photos', photosRouter)
app.use('/api/doctors', doctorsRouter)
app.use('/api/visits', visitsRouter)
app.use('/api/orders', ordersRouter)
app.use('/api/payments', paymentsRouter)
app.use('/api/attendance', attendanceRouter)
app.use('/api/tasks', tasksRouter)
app.use('/api/targets', targetsRouter)
app.use('/api/reports', reportsRouter)
app.use('/api/website', websiteRouter)
app.use('/api/invoices', invoicesRouter)
app.use(() => {
  throw notFound()
})
app.use(errorHandler)
