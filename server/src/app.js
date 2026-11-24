import cors from 'cors'
import express from 'express'
import helmet from 'helmet'

import { config, mailConfigured, storageConfigured } from './config.js'
import { ApiError } from './lib/http.js'
import { authRouter } from './routes/auth.js'
import { complaintsRouter } from './routes/complaints.js'
import { auditRouter, notificationsRouter, statsRouter } from './routes/misc.js'
import { uploadsRouter } from './routes/uploads.js'

export function createApp() {
  const app = express()

  /* Render and most hosts sit behind a proxy; this makes rate limiting see the real IP. */
  app.set('trust proxy', 1)
  app.disable('x-powered-by')
  app.use(helmet())

  app.use(
    cors({
      origin(origin, callback) {
        /* No Origin header means a tool such as curl or a health check, not a browser. */
        if (!origin || config.clientOrigins.includes(origin)) return callback(null, true)
        callback(new ApiError('This website is not allowed to use the API.', 403))
      },
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      maxAge: 600,
    }),
  )
  app.use(express.json({ limit: '200kb' }))

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      storage: storageConfigured ? 'cloudinary' : 'not-configured',
      email: mailConfigured ? (config.mail.brevoApiKey ? 'brevo-api' : 'smtp') : 'not-configured',
      /* Temporary diagnostics: which build is running and whether the Brevo key was read. */
      build: (process.env.RENDER_GIT_COMMIT || 'unknown').slice(0, 7),
      brevoKeyLoaded: Boolean(config.mail.brevoApiKey),
      mailFromSet: Boolean(config.mail.from),
    })
  })

  app.use('/api/auth', authRouter)
  app.use('/api/uploads', uploadsRouter)
  app.use('/api/complaints', complaintsRouter)
  app.use('/api/stats', statsRouter)
  app.use('/api/notifications', notificationsRouter)
  app.use('/api/audit', auditRouter)

  app.use((_req, _res, next) => next(new ApiError('That address does not exist.', 404)))

  // eslint-disable-next-line no-unused-vars
  app.use((error, _req, res, _next) => {
    if (error instanceof ApiError) return res.status(error.status).json({ message: error.message })
    if (error?.type === 'entity.parse.failed') return res.status(400).json({ message: 'That request was not valid JSON.' })
    if (error?.type === 'entity.too.large') return res.status(413).json({ message: 'That request is too large.' })
    if (error?.code === 11000) return res.status(409).json({ message: 'That record already exists.' })
    console.error(error)
    res.status(500).json({ message: 'Something went wrong on our side. Please try again.' })
  })

  return app
}
