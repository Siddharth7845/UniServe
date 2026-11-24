import type {
  RegistrationDraft,
  RegistrationResult,
  ResetRequestResult,
  TeacherRegistrationDraft,
} from '@/services/auth.mock'
import { api, clearSession, readStoredUser, saveSession } from '@/services/http'
import type { User } from '@/types'

interface SessionResponse {
  token: string
  user: User
}

async function start(path: string, body: unknown): Promise<User> {
  const { token, user } = await api<SessionResponse>('POST', path, body)
  saveSession(token, user)
  return user
}

export const signIn = (identifier: string, password: string) =>
  start('/auth/login/student', { identifier, password })

export const signInTeacher = (identifier: string, password: string) =>
  start('/auth/login/teacher', { identifier, password })

export const signInStaff = (username: string, password: string) =>
  start('/auth/login/staff', { username, password })

type RegisterResponse = SessionResponse | { verificationSent: true; email: string }

/** First call (no code) emails a code; second call (with code) creates the account. */
async function registerAt(path: string, body: unknown): Promise<RegistrationResult> {
  const data = await api<RegisterResponse>('POST', path, body)
  if ('verificationSent' in data) return { status: 'verify', email: data.email }
  saveSession(data.token, data.user)
  return { status: 'created', user: data.user }
}

export const register = (draft: RegistrationDraft) => registerAt('/auth/register/student', draft)

export const registerTeacher = (draft: TeacherRegistrationDraft) =>
  registerAt('/auth/register/teacher', draft)

export async function requestPasswordReset(email: string): Promise<ResetRequestResult> {
  const { message } = await api<{ message: string }>('POST', '/auth/password/forgot', { email })
  return { message }
}

export const resetPassword = (email: string, code: string, newPassword: string) =>
  start('/auth/password/reset', { email, code, newPassword })

export function signOut(): void {
  clearSession()
}

export function restoreSession(): User | null {
  return readStoredUser()
}

export const changePassword = (currentPassword: string, newPassword: string) =>
  start('/auth/password', { currentPassword, newPassword })
