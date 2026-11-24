import crypto from 'node:crypto'

import { config } from '../config.js'
import { ApiError } from '../lib/http.js'
import { Otp } from '../models/misc.js'
import { sendMail } from './mailer.js'

/** How long a code stays valid. */
const CODE_TTL_MS = 10 * 60 * 1000
/** Minimum wait before another code can be sent to the same address. */
const RESEND_AFTER_MS = 60 * 1000
/** Wrong guesses allowed before the code is thrown away. */
const MAX_ATTEMPTS = 5

const PURPOSE_COPY = {
  register: {
    subject: 'Your UniServe verification code',
    line: 'Use this code to finish creating your UniServe account:',
  },
  reset: {
    subject: 'Your UniServe password reset code',
    line: 'Use this code to choose a new password for your UniServe account:',
  },
}

/* Codes are stored only as a keyed hash, so a database leak does not reveal them. */
const hashCode = (email, purpose, code) =>
  crypto.createHmac('sha256', config.jwtSecret).update(`${purpose}:${email}:${code}`).digest('hex')

/**
 * Emails a fresh 6-digit code to `email` for `purpose` ("register" | "reset"),
 * replacing any earlier code for the same address and purpose.
 */
export async function issueCode(email, purpose) {
  const existing = await Otp.findOne({ email, purpose }).lean()
  if (existing && Date.now() - existing.sentAt.getTime() < RESEND_AFTER_MS) {
    throw new ApiError('A code was sent a moment ago. Please wait a minute before asking for another.', 429)
  }

  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0')
  const copy = PURPOSE_COPY[purpose]

  /* Send first: if the email fails, the previous code (if any) still works. */
  await sendMail({
    to: email,
    subject: copy.subject,
    text: `${copy.line}\n\n    ${code}\n\nThe code expires in 10 minutes. If you did not ask for it, you can ignore this email — nothing will change.\n\nUniServe · Grievance Cell`,
  })

  await Otp.findOneAndUpdate(
    { email, purpose },
    {
      email,
      purpose,
      codeHash: hashCode(email, purpose, code),
      attempts: 0,
      sentAt: new Date(),
      expiresAt: new Date(Date.now() + CODE_TTL_MS),
    },
    { upsert: true },
  )
}

/** Checks a code and uses it up. Throws a 400 with a plain explanation if it is wrong. */
export async function consumeCode(email, purpose, code) {
  const clean = String(code ?? '').replace(/\s/g, '')
  if (!/^\d{6}$/.test(clean)) throw new ApiError('Enter the 6-digit code from the email.', 400)

  const record = await Otp.findOne({ email, purpose })
  if (!record || record.expiresAt.getTime() < Date.now()) {
    throw new ApiError('That code has expired. Ask for a new one.', 400)
  }
  if (record.attempts >= MAX_ATTEMPTS) {
    await record.deleteOne()
    throw new ApiError('Too many wrong codes. Ask for a new one.', 400)
  }

  const expected = Buffer.from(record.codeHash, 'hex')
  const actual = Buffer.from(hashCode(email, purpose, clean), 'hex')
  if (!crypto.timingSafeEqual(expected, actual)) {
    record.attempts += 1
    await record.save()
    throw new ApiError('That code is not correct. Check the email and try again.', 400)
  }

  await record.deleteOne()
}
