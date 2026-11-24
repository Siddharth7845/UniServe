import { API_URL } from '@/config'
import { userById } from '@/data/users'
import { ApiError } from '@/services/client'
import type { Role, User } from '@/types'

/**
 * The browser side of the real API. Used only when `VITE_API_URL` is set.
 *
 * The sign-in token lives in `sessionStorage`: it survives a page reload but
 * is gone when the tab is closed, which suits shared college computers.
 */

const TOKEN_KEY = 'uniserve.token'
const USER_KEY = 'uniserve.user'

export const SIGNED_OUT_EVENT = 'uniserve:signed-out'

export function getToken(): string | null {
  try {
    return window.sessionStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function saveSession(token: string, user: User): void {
  try {
    window.sessionStorage.setItem(TOKEN_KEY, token)
    window.sessionStorage.setItem(USER_KEY, JSON.stringify(user))
  } catch {
    /* Private browsing can block storage; the session then lasts until reload. */
  }
  rememberPeople([user])
}

export function clearSession(): void {
  try {
    window.sessionStorage.removeItem(TOKEN_KEY)
    window.sessionStorage.removeItem(USER_KEY)
  } catch {
    /* Nothing to clear. */
  }
}

export function readStoredUser(): User | null {
  try {
    if (!getToken()) return null
    const raw = window.sessionStorage.getItem(USER_KEY)
    if (!raw) return null
    const user = JSON.parse(raw) as User
    rememberPeople([user])
    return user
  } catch {
    return null
  }
}

/** The few fields the API shares about people mentioned on a complaint. */
export interface PersonRef {
  id: string
  name: string
  initials?: string
  role: Role
  title?: string
}

/**
 * Names on a complaint (the assigned officer, who wrote a message) are looked up
 * by id all over the interface. The API sends the people each response mentions,
 * and this adds them to the same lookup the demo data uses.
 */
export function rememberPeople(people: (PersonRef | User)[] | undefined): void {
  people?.forEach((person) => {
    const existing = userById.get(person.id)
    userById.set(person.id, {
      email: '',
      ...existing,
      ...person,
    } as User)
  })
}

type Method = 'GET' | 'POST'

export async function api<T>(method: Method, path: string, body?: unknown): Promise<T> {
  const token = getToken()
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData

  const headers: Record<string, string> = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json'

  let response: Response
  try {
    response = await fetch(`${API_URL}/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(
      'We could not reach the server. Check your internet connection and try again.',
      503,
    )
  }

  if (!response.ok) {
    let message = 'Something went wrong. Please try again.'
    try {
      const data = (await response.json()) as { message?: string }
      if (data.message) message = data.message
    } catch {
      /* Keep the generic message. */
    }

    /* An expired or invalid token: sign out everywhere. Wrong-password errors
       arrive with no token present, so they are left alone. */
    if (response.status === 401 && token) {
      clearSession()
      window.dispatchEvent(new Event(SIGNED_OUT_EVENT))
    }
    throw new ApiError(message, response.status)
  }

  return (await response.json()) as T
}

/** Builds "?a=1&b=2", skipping empty values and the "ALL" placeholder. */
export function queryString(params: Record<string, unknown>): string {
  const search = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '' || value === 'ALL') return
    search.set(key, String(value))
  })
  const text = search.toString()
  return text ? `?${text}` : ''
}
