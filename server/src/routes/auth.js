import bcrypt from 'bcryptjs'
import { Router } from 'express'
import rateLimit from 'express-rate-limit'

import { config, mailConfigured } from '../config.js'
import { ApiError, asyncHandler, str } from '../lib/http.js'
import { checkStudyDetails } from '../lib/programmes.js'
import { authenticate, signToken } from '../middleware/auth.js'
import { User, newUserId, publicUser } from '../models/User.js'
import { consumeCode, issueCode } from '../services/otp.js'

export const authRouter = Router()

/* Slows down password guessing without bothering normal use. Only failed
   attempts count, so a whole hostel sharing one connection can still sign in. */
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many attempts. Please wait a few minutes and try again.' },
})
authRouter.use(limiter)

const PHONE = /^(\+91[\s-]?)?[6-9]\d{9}$/
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const initialsOf = (name) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join('')

const session = (user) => ({ token: signToken(user), user: publicUser(user) })

/** One message for "no such account" and "wrong password", so accounts cannot be probed. */
const BAD_LOGIN = 'Those details do not match an account. Please check and try again.'

async function findWithPassword(filter) {
  return User.findOne(filter).select('+passwordHash')
}

/* ---------------------------------------------------------------- sign in */

authRouter.post('/login/student', asyncHandler(async (req, res) => {
  /* Students sign in with their URN (University Roll No.) only, not their email. */
  if (typeof req.body.identifier === 'string' && req.body.identifier.includes('@')) {
    throw new ApiError('Students sign in with their URN (University Roll No.), not their email.', 400)
  }
  const identifier = str(req.body.identifier, 'URN (University Roll No.)', { max: 20 }).toLowerCase()
  const password = str(req.body.password, 'Password', { max: 200 })

  const user = await findWithPassword({ studentId: identifier })
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) throw new ApiError(BAD_LOGIN, 401)

  /* Only after the password is right do we say which door they should use. */
  if (user.role === 'TEACHER') throw new ApiError('That is a staff account. Please sign in from the Staff page.', 403)
  if (user.role !== 'STUDENT') throw new ApiError('Officers sign in from the Admin page.', 403)
  res.json(session(user))
}))

authRouter.post('/login/teacher', asyncHandler(async (req, res) => {
  const identifier = str(req.body.identifier, 'Email or employee ID', { max: 120 }).toLowerCase()
  const password = str(req.body.password, 'Password', { max: 200 })

  const user = await findWithPassword({
    $or: [{ email: identifier }, { employeeId: new RegExp(`^${identifier.replace(/[^a-z0-9-]/g, '')}$`, 'i') }],
  })
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) throw new ApiError(BAD_LOGIN, 401)

  if (user.role === 'STUDENT') throw new ApiError('That is a student account. Please sign in from the Student page.', 403)
  if (user.role !== 'TEACHER') throw new ApiError('Officers sign in from the Admin page.', 403)
  res.json(session(user))
}))

authRouter.post('/login/staff', asyncHandler(async (req, res) => {
  const username = str(req.body.username, 'Username', { max: 80 }).toLowerCase()
  const password = str(req.body.password, 'Password', { max: 200 })

  const user = await findWithPassword({ username })
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) throw new ApiError(BAD_LOGIN, 401)
  res.json(session(user))
}))

/* ----------------------------------------------------------- registration */

/* Every code request sends an email, so these are capped per connection
   whether they succeed or not. */
const codeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many codes requested. Please wait a few minutes and try again.' },
})

/** A college address, lower-cased. Throws a plain 400 otherwise. */
function collegeEmail(value) {
  const email = str(value, 'College email', { max: 120 }).toLowerCase()
  if (!EMAIL.test(email)) throw new ApiError('Enter a valid college email address.', 400)
  if (!email.endsWith(`@${config.collegeEmailDomain}`)) {
    throw new ApiError(`Use your college email address ending in @${config.collegeEmailDomain}.`, 400)
  }
  return email
}

/**
 * Two calls make one sign-up. Without `code`, the details are checked and a
 * 6-digit code is emailed (202). With `code`, the code is checked and the
 * account is created (201). The email address is therefore proven to belong to
 * the person before any account exists.
 */
const hasCode = (req) => req.body?.code !== undefined && req.body?.code !== null && req.body?.code !== ''

/** Rate-limits only the calls that send an email. */
const limitCodeRequests = (req, res, next) => (hasCode(req) ? next() : codeLimiter(req, res, next))

async function finishOrSendCode(req, res, email, create) {
  if (!hasCode(req)) {
    await issueCode(email, 'register')
    res.status(202).json({ verificationSent: true, email })
    return
  }
  await consumeCode(email, 'register', req.body.code)
  const user = await create()
  res.status(201).json(session(user))
}

authRouter.post('/register/student', limitCodeRequests, asyncHandler(async (req, res) => {
  const urn = str(req.body.urn, 'URN', { max: 12 })
  if (!/^\d{6,12}$/.test(urn)) throw new ApiError('A URN is 6 to 12 digits, for example 2315179.', 400)
  const name = str(req.body.name, 'Full name', { min: 2, max: 100 })
  const email = collegeEmail(req.body.email)
  const study = checkStudyDetails(req.body)
  if (!study.ok) throw new ApiError(study.error, 400)
  const section = typeof req.body.section === 'string' ? req.body.section.trim().slice(0, 20) : ''
  const batch = str(req.body.batch, 'Batch', { max: 20 })
  if (!/^\d{4}-\d{4}$/.test(batch)) {
    throw new ApiError('Enter your batch as admission and passing year, for example 2023-2027.', 400)
  }
  const phone = str(req.body.phone, 'Phone number', { max: 20 })
  if (!PHONE.test(phone.replace(/\s|-/g, ''))) throw new ApiError('Enter a 10-digit Indian mobile number.', 400)
  const password = str(req.body.password, 'Password', { min: 8, max: 200 })

  if (await User.exists({ studentId: urn })) {
    throw new ApiError('An account already exists for that URN. Try signing in.', 409)
  }
  if (await User.exists({ email })) {
    throw new ApiError('An account already exists for that email. Try signing in.', 409)
  }

  await finishOrSendCode(req, res, email, async () =>
    User.create({
      id: newUserId('stu'),
      name,
      email,
      emailVerified: true,
      role: 'STUDENT',
      studentId: urn,
      course: study.value.course,
      branch: study.value.branch,
      year: study.value.year,
      programme: study.value.programme,
      section: section || undefined,
      batch,
      phone,
      initials: initialsOf(name),
      passwordHash: await bcrypt.hash(password, 10),
    }),
  )
}))

authRouter.post('/register/teacher', limitCodeRequests, asyncHandler(async (req, res) => {
  const name = str(req.body.name, 'Full name', { min: 2, max: 100 })
  const employeeId = str(req.body.employeeId, 'Employee ID', { max: 12 }).toUpperCase()
  if (!/^[A-Z0-9-]{3,12}$/.test(employeeId)) {
    throw new ApiError('An employee ID is 3 to 12 letters or digits, for example T1042.', 400)
  }
  const department = str(req.body.department, 'Department', { max: 100 })
  const designation = str(req.body.designation, 'Designation', { max: 60 })
  const email = collegeEmail(req.body.email)
  const phone = str(req.body.phone, 'Phone number', { max: 20 })
  if (!PHONE.test(phone.replace(/\s|-/g, ''))) throw new ApiError('Enter a 10-digit Indian mobile number.', 400)
  const password = str(req.body.password, 'Password', { min: 8, max: 200 })

  if (await User.exists({ $or: [{ email }, { employeeId }] })) {
    throw new ApiError('An account already exists for that email or employee ID. Try signing in.', 409)
  }

  await finishOrSendCode(req, res, email, async () =>
    User.create({
      id: newUserId('tch'),
      name,
      email,
      emailVerified: true,
      role: 'TEACHER',
      employeeId,
      designation,
      department,
      title: designation,
      phone,
      initials: initialsOf(name),
      passwordHash: await bcrypt.hash(password, 10),
    }),
  )
}))

/* ---------------------------------------------------------- forgot password */

/* Always the same answer, so the form cannot be used to find out who has an account. */
const RESET_SENT = {
  ok: true,
  message: 'If an account uses that email, a code is on its way. It expires in 10 minutes.',
}

authRouter.post('/password/forgot', codeLimiter, asyncHandler(async (req, res) => {
  const email = str(req.body.email, 'Email', { max: 120 }).toLowerCase()
  if (!EMAIL.test(email)) throw new ApiError('Enter the email address on your account.', 400)

  /* Checked before looking the account up, so this error says nothing about who exists. */
  if (!mailConfigured && config.isProduction) {
    throw new ApiError('Email is not set up on the server yet. Please contact the Grievance Cell.', 503)
  }

  if (await User.exists({ email })) {
    try {
      await issueCode(email, 'reset')
    } catch (error) {
      /* "Too soon" would reveal that the account exists; the earlier code still works. */
      if (!(error instanceof ApiError && error.status === 429)) throw error
    }
  }
  res.json(RESET_SENT)
}))

authRouter.post('/password/reset', asyncHandler(async (req, res) => {
  const email = str(req.body.email, 'Email', { max: 120 }).toLowerCase()
  const newPassword = str(req.body.newPassword, 'New password', { min: 8, max: 200 })

  await consumeCode(email, 'reset', req.body.code)
  const user = await findWithPassword({ email })
  if (!user) throw new ApiError('That code has expired. Ask for a new one.', 400)

  user.passwordHash = await bcrypt.hash(newPassword, 10)
  user.mustChangePassword = false
  user.emailVerified = true
  await user.save()
  res.json(session(user))
}))

/* ------------------------------------------------------------------- me */

authRouter.get('/me', authenticate, (req, res) => {
  res.json({ user: publicUser(req.user) })
})

/* -------------------------------------------------------- change password */

authRouter.post('/password', authenticate, asyncHandler(async (req, res) => {
  const currentPassword = str(req.body.currentPassword, 'Current password', { max: 200 })
  const newPassword = str(req.body.newPassword, 'New password', { min: 8, max: 200 })
  if (newPassword === currentPassword) {
    throw new ApiError('Choose a new password that is different from the current one.', 400)
  }

  const user = await findWithPassword({ id: req.user.id })
  /* 400, not 401: a mistyped current password must not end the session. */
  if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw new ApiError('Your current password is not correct.', 400)
  }

  user.passwordHash = await bcrypt.hash(newPassword, 10)
  user.mustChangePassword = false
  await user.save()
  res.json(session(user))
}))
