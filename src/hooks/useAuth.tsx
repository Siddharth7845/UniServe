import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'

import * as authService from '@/services/auth'
import { SIGNED_OUT_EVENT } from '@/services/http'

/* Kept here, not imported from the page, so the auth hook does not pull in the form. */
const DRAFT_KEY_PREFIX = 'uniserve.draft.'
import type { User } from '@/types'

interface AuthContextValue {
  user: User | null
  signIn: (identifier: string, password: string) => Promise<User>
  signInTeacher: (identifier: string, password: string) => Promise<User>
  signInStaff: (username: string, password: string) => Promise<User>
  register: (draft: authService.RegistrationDraft) => Promise<authService.RegistrationResult>
  registerTeacher: (
    draft: authService.TeacherRegistrationDraft,
  ) => Promise<authService.RegistrationResult>
  resetPassword: (email: string, code: string, newPassword: string) => Promise<User>
  changePassword: (currentPassword: string, newPassword: string) => Promise<User>
  signOut: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  /* Restored synchronously so a protected route never renders a signed-out
     frame before the session is known. */
  const [user, setUser] = useState<User | null>(() => authService.restoreSession())

  /* The real API reports an expired session by dispatching this event. */
  useEffect(() => {
    const onSignedOut = () => {
      setUser(null)
    }
    window.addEventListener(SIGNED_OUT_EVENT, onSignedOut)
    return () => {
      window.removeEventListener(SIGNED_OUT_EVENT, onSignedOut)
    }
  }, [])

  const signIn = useCallback(async (identifier: string, password: string) => {
    const next = await authService.signIn(identifier, password)
    setUser(next)
    return next
  }, [])

  const signInTeacher = useCallback(async (identifier: string, password: string) => {
    const next = await authService.signInTeacher(identifier, password)
    setUser(next)
    return next
  }, [])

  const registerTeacher = useCallback(async (draft: authService.TeacherRegistrationDraft) => {
    const result = await authService.registerTeacher(draft)
    if (result.status === 'created') setUser(result.user)
    return result
  }, [])

  const signInStaff = useCallback(async (username: string, password: string) => {
    const next = await authService.signInStaff(username, password)
    setUser(next)
    return next
  }, [])

  const register = useCallback(async (draft: authService.RegistrationDraft) => {
    const result = await authService.register(draft)
    if (result.status === 'created') setUser(result.user)
    return result
  }, [])

  const resetPassword = useCallback(async (email: string, code: string, newPassword: string) => {
    const next = await authService.resetPassword(email, code, newPassword)
    setUser(next)
    return next
  }, [])

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    const next = await authService.changePassword(currentPassword, newPassword)
    setUser(next)
    return next
  }, [])

  const signOut = useCallback(() => {
    /* Saved complaint drafts can be sensitive and lab computers are shared. */
    try {
      for (const key of Object.keys(window.localStorage)) {
        if (key.startsWith(DRAFT_KEY_PREFIX)) window.localStorage.removeItem(key)
      }
    } catch {
      /* Storage blocked: there are no drafts to remove. */
    }
    authService.signOut()
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({
      user,
      signIn,
      signInTeacher,
      signInStaff,
      register,
      registerTeacher,
      changePassword,
      resetPassword,
      signOut,
    }),
    [
      user,
      signIn,
      signInTeacher,
      signInStaff,
      register,
      registerTeacher,
      changePassword,
      resetPassword,
      signOut,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>.')
  return context
}

/**
 * For screens that are only ever reached behind `<ProtectedRoute>`, where a
 * null user would be a routing bug rather than a state to handle.
 */
export function useCurrentUser(): User {
  const { user } = useAuth()
  if (!user) throw new Error('useCurrentUser called outside a protected route.')
  return user
}
