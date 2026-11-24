import nodemailer from 'nodemailer'

import { config, mailConfigured } from '../config.js'
import { ApiError } from '../lib/http.js'

let transport

function getTransport() {
  if (!transport) {
    transport = nodemailer.createTransport({
      host: config.mail.host,
      port: config.mail.port,
      secure: config.mail.port === 465,
      auth: { user: config.mail.user, pass: config.mail.pass },
    })
  }
  return transport
}

/**
 * Sends one plain email. Without SMTP settings, development prints the message
 * to the server console instead (so sign-up can be tried locally), and
 * production refuses rather than pretending the email went out.
 */
export async function sendMail({ to, subject, text }) {
  if (!mailConfigured) {
    if (config.isProduction) {
      throw new ApiError('Email is not set up on the server yet. Please contact the Grievance Cell.', 503)
    }
    console.log(`\n[mail not configured — development only]\nTo: ${to}\nSubject: ${subject}\n\n${text}\n`)
    return
  }

  try {
    await getTransport().sendMail({ from: config.mail.from, to, subject, text })
  } catch (error) {
    console.error('Sending email failed:', error?.message ?? error)
    throw new ApiError('We could not send the email just now. Please try again in a few minutes.', 502)
  }
}
