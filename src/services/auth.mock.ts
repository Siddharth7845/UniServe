import { COLLEGE_EMAIL_DOMAIN } from '@/config'
import { userById, users } from '@/data/users'
import { ApiError, request } from '@/services/client'
import { db } from '@/services/store'
import { checkStudyDetails } from '@/lib/programmes'
import { initialsOf } from '@/lib/utils'
import type { User } from '@/types'

/**
 * Prototype authentication.
 *
 * The session is kept in `sessionStorage` so a page reload does not throw the
 * demo away, but closing the tab always signs out. No password is ever stored
 * or checked against anything real — any password of six or more characters is
 * accepted for a known URN (students) or college address (staff).
 */

const SESSION_KEY = 'uniserve.session'

/**
 * The two fixed operational logins. Real deployments would authenticate these
 * against the college directory like anyone else; they exist as named accounts
 * here so the administration and grievance portals can be demonstrated without
 * knowing a person's email address.
 */
export const STAFF_LOGINS: { username: string; userId: string; label: string }[] = [
  { username: 'GNDECadmin', userId: 'staff-rahul', label: 'Grievance Officer (all departments)' },
  { username: 'cse.officer', userId: 'off-cse', label: 'CSE officer' },
  { username: 'appliedscience.officer', userId: 'off-applied-science', label: 'Applied Science officer' },
  { username: 'eeece.officer', userId: 'off-eeece', label: 'EE / ECE officer' },
  { username: 'me.officer', userId: 'off-me', label: 'ME officer' },
  { username: 'ce.officer', userId: 'off-ce', label: 'CE officer' },
  { username: 'workshop.officer', userId: 'off-workshop', label: 'Workshop officer' },
  { username: 'hostel.officer', userId: 'off-hostel', label: 'Hostel officer' },
]

const STAFF_PASSWORD = '123456'

export async function signIn(identifier: string, password: string): Promise<User> {
  return request(
    () => {
      const needle = identifier.trim().toLowerCase()
      if (!needle) throw new ApiError('Enter your URN (University Roll No.).', 400)
      if (needle.includes('@')) throw new ApiError('Students sign in with their URN (University Roll No.), not their email.', 400)
      if (password.length < 6) {
        throw new ApiError('That password does not look right. Please try again.', 401)
      }

      if (STAFF_LOGINS.some((entry) => entry.username.toLowerCase() === needle)) {
        throw new ApiError('Officers sign in from the Admin page.', 403)
      }

      /* Students sign in with their URN only; the college email is not accepted here. */
      const user = users.find((candidate) => candidate.studentId?.toLowerCase() === needle)

      if (!user) {
        throw new ApiError('We could not find an account for that URN (University Roll No.).', 404)
      }
      if (user.role === 'TEACHER') {
        throw new ApiError('That is a staff account. Please sign in from the Staff page.', 403)
      }
      if (user.role !== 'STUDENT') {
        throw new ApiError('Officers sign in from the Admin page.', 403)
      }

      persist(user.id)
      return user
    },
    { latency: [450, 800] },
  )
}

/** Teacher (staff) sign-in, by college email or employee id. */
export async function signInTeacher(identifier: string, password: string): Promise<User> {
  return request(
    () => {
      const needle = identifier.trim().toLowerCase()
      if (!needle) throw new ApiError('Enter your college email or employee ID.', 400)
      if (password.length < 6) {
        throw new ApiError('That password does not look right. Please try again.', 401)
      }

      const user = users.find(
        (candidate) =>
          candidate.email.toLowerCase() === needle ||
          candidate.employeeId?.toLowerCase() === needle ||
          candidate.studentId?.toLowerCase() === needle ||
          candidate.email.split('@')[0].toLowerCase() === needle,
      )

      if (!user) {
        throw new ApiError('We could not find a staff account for that email or employee ID.', 404)
      }
      if (user.role === 'STUDENT') {
        throw new ApiError('That is a student account. Please sign in from the Student page.', 403)
      }
      if (user.role !== 'TEACHER') {
        throw new ApiError('Officers sign in from the Admin page.', 403)
      }

      persist(user.id)
      return user
    },
    { latency: [450, 800] },
  )
}

/** Administration / grievance cell sign-in, by fixed username. */
export async function signInStaff(username: string, password: string): Promise<User> {
  return request(
    () => {
      const needle = username.trim().toLowerCase()
      if (!needle) throw new ApiError('Enter your staff username.', 400)

      const entry = STAFF_LOGINS.find((candidate) => candidate.username.toLowerCase() === needle)
      if (!entry) {
        throw new ApiError('That is not a recognised administration username.', 404)
      }
      if (password !== STAFF_PASSWORD) {
        throw new ApiError('That password is not correct.', 401)
      }

      return finish(entry.userId)
    },
    { latency: [450, 800] },
  )
}

/* ------------------------------------------------------------ registration */

/**
 * Sign-up is two calls: without `code` the details are checked and a code is
 * "emailed"; with `code` the account is created.
 */
export type RegistrationResult =
  | { status: 'created'; user: User }
  | {
      status: 'verify'
      email: string
      /** Demo mode only: there is no email, so the code is handed back to show on screen. */
      demoCode?: string
    }

/* ------------------------------------------------ demo one-time codes */

const demoCodes = new Map<string, string>()

function sendDemoCode(email: string, purpose: 'register' | 'reset'): string {
  const code = String(Math.floor(Math.random() * 1_000_000)).padStart(6, '0')
  demoCodes.set(`${purpose}:${email}`, code)
  return code
}

function consumeDemoCode(email: string, purpose: 'register' | 'reset', code: string): void {
  const key = `${purpose}:${email}`
  const clean = code.replace(/\s/g, '')
  if (!/^\d{6}$/.test(clean)) throw new ApiError('Enter the 6-digit code from the email.', 400)
  if (demoCodes.get(key) !== clean) {
    throw new ApiError('That code is not correct. Check the email and try again.', 400)
  }
  demoCodes.delete(key)
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function collegeEmail(raw: string): string {
  const email = raw.trim().toLowerCase()
  if (!EMAIL_PATTERN.test(email)) throw new ApiError('Enter a valid college email address.', 400)
  if (!email.endsWith(`@${COLLEGE_EMAIL_DOMAIN}`)) {
    throw new ApiError(`Use your college email address ending in @${COLLEGE_EMAIL_DOMAIN}.`, 400)
  }
  return email
}

export interface RegistrationDraft {
  /** University Roll Number — this becomes the username. */
  urn: string
  name: string
  /** College email. A code is sent here before the account is created. */
  email: string
  /** A programme id from src/lib/programmes.ts, e.g. "B.Tech". */
  course: string
  /** Branch or specialisation, when the course has them. */
  branch: string
  /** Year of study, "1" to the programme's length. */
  year: string
  /** Optional: not every programme has sections. */
  section: string
  batch: string
  phone: string
  password: string
  /** The 6-digit code from the verification email. Absent on the first call. */
  code?: string
}

/**
 * Creates a student account.
 *
 * The new record is written to the seed array, the id lookup and the in-memory
 * store together, because the prototype reads identities from all three. Like
 * every other write in this app it lives in memory only and is gone on reload.
 */
export async function register(draft: RegistrationDraft): Promise<RegistrationResult> {
  return request(
    () => {
      const urn = draft.urn.trim()
      const name = draft.name.trim()

      if (!urn) throw new ApiError('Enter your URN.', 400)
      if (!/^\d{6,12}$/.test(urn)) {
        throw new ApiError('A URN is 6 to 12 digits, for example 2315179.', 400)
      }
      if (!name) throw new ApiError('Enter your full name.', 400)
      const email = collegeEmail(draft.email)
      const study = checkStudyDetails(draft)
      if (!study.ok) throw new ApiError(study.error, 400)
      if (!/^\d{4}-\d{4}$/.test(draft.batch.trim())) {
        throw new ApiError('Enter your batch as admission and passing year, for example 2023-2027.', 400)
      }

      const phone = draft.phone.trim()
      if (!/^(\+91[\s-]?)?[6-9]\d{9}$/.test(phone.replace(/\s|-/g, ''))) {
        throw new ApiError('Enter a 10-digit Indian mobile number.', 400)
      }
      if (draft.password.length < 8) {
        throw new ApiError('Choose a password of at least eight characters.', 400)
      }

      const taken = users.some(
        (candidate) => candidate.studentId?.toLowerCase() === urn.toLowerCase(),
      )
      if (taken) {
        throw new ApiError('An account already exists for that URN. Try signing in.', 409)
      }
      if (users.some((candidate) => candidate.email.toLowerCase() === email)) {
        throw new ApiError('An account already exists for that email. Try signing in.', 409)
      }

      if (!draft.code) return { status: 'verify', email, demoCode: sendDemoCode(email, 'register') }
      consumeDemoCode(email, 'register', draft.code)

      const user: User = {
        id: `stu-${urn}`,
        name,
        email,
        role: 'STUDENT',
        studentId: urn,
        course: study.value.course,
        branch: study.value.branch,
        year: study.value.year,
        programme: study.value.programme,
        section: draft.section.trim() || undefined,
        batch: draft.batch.trim(),
        phone,
        initials: initialsOf(name),
      }

      users.push(user)
      userById.set(user.id, user)
      db.users.push(structuredClone(user))

      persist(user.id)
      return { status: 'created', user }
    },
    { latency: [500, 900] },
  )
}

export interface TeacherRegistrationDraft {
  name: string
  employeeId: string
  department: string
  designation: string
  email: string
  phone: string
  password: string
  /** The 6-digit code from the verification email. Absent on the first call. */
  code?: string
}

/** Creates a teacher account. Like every write in the prototype it lives in memory only. */
export async function registerTeacher(
  draft: TeacherRegistrationDraft,
): Promise<RegistrationResult> {
  return request(
    () => {
      const name = draft.name.trim()
      const employeeId = draft.employeeId.trim().toUpperCase()
      const phone = draft.phone.trim()

      if (!name) throw new ApiError('Enter your full name.', 400)
      if (!/^[A-Za-z0-9-]{3,12}$/.test(employeeId)) {
        throw new ApiError('An employee ID is 3 to 12 letters or digits, for example T1042.', 400)
      }
      if (!draft.department.trim()) throw new ApiError('Choose your department.', 400)
      if (!draft.designation.trim()) throw new ApiError('Choose your designation.', 400)
      const email = collegeEmail(draft.email)
      if (!/^(\+91[\s-]?)?[6-9]\d{9}$/.test(phone.replace(/\s|-/g, ''))) {
        throw new ApiError('Enter a 10-digit Indian mobile number.', 400)
      }
      if (draft.password.length < 8) {
        throw new ApiError('Choose a password of at least eight characters.', 400)
      }

      const taken = users.some(
        (candidate) =>
          candidate.email.toLowerCase() === email ||
          candidate.employeeId?.toLowerCase() === employeeId.toLowerCase(),
      )
      if (taken) {
        throw new ApiError('An account already exists for that email or employee ID. Try signing in.', 409)
      }

      if (!draft.code) return { status: 'verify', email, demoCode: sendDemoCode(email, 'register') }
      consumeDemoCode(email, 'register', draft.code)

      const user: User = {
        id: `tch-${employeeId.toLowerCase()}`,
        name,
        email,
        role: 'TEACHER',
        employeeId,
        designation: draft.designation.trim(),
        department: draft.department.trim(),
        title: draft.designation.trim(),
        phone,
        initials: initialsOf(name),
      }

      users.push(user)
      userById.set(user.id, user)
      db.users.push(structuredClone(user))

      persist(user.id)
      return { status: 'created', user }
    },
    { latency: [500, 900] },
  )
}

/* --------------------------------------------------------- forgot password */

export interface ResetRequestResult {
  message: string
  /** Demo mode only, as with sign-up. */
  demoCode?: string
}

export async function requestPasswordReset(rawEmail: string): Promise<ResetRequestResult> {
  return request(
    () => {
      const email = rawEmail.trim().toLowerCase()
      if (!EMAIL_PATTERN.test(email)) throw new ApiError('Enter the email address on your account.', 400)
      const message = 'If an account uses that email, a code is on its way. It expires in 10 minutes.'
      const known = users.some((candidate) => candidate.email.toLowerCase() === email)
      return known ? { message, demoCode: sendDemoCode(email, 'reset') } : { message }
    },
    { latency: [400, 700] },
  )
}

export async function resetPassword(rawEmail: string, code: string, newPassword: string): Promise<User> {
  return request(
    () => {
      const email = rawEmail.trim().toLowerCase()
      if (newPassword.length < 8) {
        throw new ApiError('Choose a new password of at least eight characters.', 400)
      }
      consumeDemoCode(email, 'reset', code)
      const user = users.find((candidate) => candidate.email.toLowerCase() === email)
      if (!user) throw new ApiError('That code has expired. Ask for a new one.', 400)
      persist(user.id)
      return user
    },
    { latency: [400, 700] },
  )
}

export function signOut(): void {
  try {
    window.sessionStorage.removeItem(SESSION_KEY)
  } catch {
    /* Private browsing can block storage; the in-memory session still clears. */
  }
}

/** Restore a session synchronously on boot, so no protected page ever flashes. */
export function restoreSession(): User | null {
  try {
    const id = window.sessionStorage.getItem(SESSION_KEY)
    if (!id) return null
    return userById.get(id) ?? null
  } catch {
    return null
  }
}

function finish(userId: string): User {
  const user = userById.get(userId)
  if (!user) throw new ApiError('That account is no longer available.', 404)
  persist(user.id)
  return user
}

function persist(userId: string): void {
  try {
    window.sessionStorage.setItem(SESSION_KEY, userId)
  } catch {
    /* Non-fatal: the session simply will not survive a reload. */
  }
}

/**
 * Demo mode checks no real passwords, so this only applies the same rules the
 * server does and confirms the change.
 */
export async function changePassword(currentPassword: string, newPassword: string): Promise<User> {
  return request(
    () => {
      const id = window.sessionStorage.getItem(SESSION_KEY)
      const user = id ? userById.get(id) : undefined
      if (!user) throw new ApiError('Please sign in to continue.', 401)
      if (currentPassword.length < 6) throw new ApiError('Your current password is not correct.', 400)
      if (newPassword.length < 8) throw new ApiError('Choose a new password of at least eight characters.', 400)
      if (newPassword === currentPassword) {
        throw new ApiError('Choose a new password that is different from the current one.', 400)
      }
      return user
    },
    { latency: [400, 700] },
  )
}
