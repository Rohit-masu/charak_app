import { app } from './app.js'
import { config } from './config.js'
import { db } from './db.js'
import { removeUnusedPhotos } from './lib/photos.js'

const server = app.listen(config.PORT, (error) => {
  if (error) throw error
  console.log(`API running on http://localhost:${config.PORT}`)
})

const cleanUp = () => void removeUnusedPhotos().catch((error) => console.error('Photo clean-up failed', error))
cleanUp()
setInterval(cleanUp, 6 * 60 * 60 * 1000).unref()

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => server.close(() => void db.$disconnect().then(() => process.exit(0))))
}
