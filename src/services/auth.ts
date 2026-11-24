import { USE_API } from '@/config'
import * as mock from '@/services/auth.mock'
import * as remote from '@/services/auth.remote'

/**
 * Sign-in. With `VITE_API_URL` set, accounts, passwords and sessions are real
 * and live on the server. Otherwise this is the in-browser demo.
 */
export { STAFF_LOGINS } from '@/services/auth.mock'
export type {
  RegistrationDraft,
  RegistrationResult,
  ResetRequestResult,
  TeacherRegistrationDraft,
} from '@/services/auth.mock'

const impl = USE_API ? remote : mock

export const signIn = impl.signIn
export const signInTeacher = impl.signInTeacher
export const signInStaff = impl.signInStaff
export const register = impl.register
export const registerTeacher = impl.registerTeacher
export const signOut = impl.signOut
export const restoreSession = impl.restoreSession
export const changePassword = impl.changePassword
export const requestPasswordReset = impl.requestPasswordReset
export const resetPassword = impl.resetPassword
