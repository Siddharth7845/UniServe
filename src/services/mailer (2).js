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
      /* Fail in seconds, not minutes, if the host blocks the port. */
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    })
  }
  return transport
}

/** Splits  "UniServe <a@b.com>"  into a name and an address. */
function parseFrom(from) {
  const match = /^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/.exec(from)
  if (match) return { name: match[1].trim() || 'UniServe', email: match[2].trim() }
  return { name: 'UniServe', email: from.trim() }
}

/** Sends through Brevo's web API (HTTPS), which free hosts do not block. */
async function sendWithBrevoApi({ to, subject, text }) {
  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': config.mail.brevoApiKey, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ sender: parseFrom(config.mail.from), to: [{ email: to }], subject, textContent: text }),
    signal: AbortSignal.timeout(15_000),
  })
  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new Error(`Brevo API ${response.status}: ${detail.slice(0, 300)}`)
  }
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
    if (config.mail.brevoApiKey) await sendWithBrevoApi({ to, subject, text })
    else await getTransport().sendMail({ from: config.mail.from, to, subject, text })
  } catch (error) {
    console.error('Sending email failed:', error?.message ?? error)
    throw new ApiError('We could not send the email just now. Please try again in a few minutes.', 502)
  }
}
