import mongoose from 'mongoose'

import { createApp } from './app.js'
import { config, mailConfigured, storageConfigured } from './config.js'
import { startScheduler } from './services/scheduler.js'

mongoose.set('strictQuery', true)

async function main() {
  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 15000 })
  console.log('Connected to MongoDB.')

  /* Make sure the unique indexes exist before taking requests. */
  await mongoose.connection.syncIndexes()

  const app = createApp()
  app.listen(config.port, () => {
    console.log(`UniServe API listening on port ${config.port}.`)
    console.log(`Allowed website origins: ${config.clientOrigins.join(', ')}`)
    if (!storageConfigured) console.warn('Cloudinary is not configured: file uploads are disabled.')
    if (!mailConfigured) console.warn('Email (SMTP) is not configured: no emails will be sent.')
  })

  /* Deadline reminders, automatic escalation and auto-closing. */
  startScheduler()
}

main().catch((error) => {
  console.error('Could not start the server:', error.message)
  process.exit(1)
})
