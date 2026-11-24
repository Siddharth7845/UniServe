/**
 * Where the website gets its data.
 *
 * With `VITE_API_URL` set (for example https://uniserve-api.onrender.com) the
 * website talks to the real backend. Without it, it runs on built-in demo data
 * in the browser, exactly as it did before there was a backend, which is also
 * what the automated tests use.
 */
export const API_URL: string = (
  (import.meta.env.VITE_API_URL as string | undefined) ?? ''
)
  .trim()
  .replace(/\/$/, '')

export const USE_API: boolean = API_URL !== ''

/** Staff (teacher) accounts must use an address on this domain. Mirrors the server's COLLEGE_EMAIL_DOMAIN. */
export const COLLEGE_EMAIL_DOMAIN: string = (
  (import.meta.env.VITE_COLLEGE_EMAIL_DOMAIN as string | undefined) || 'gndec.ac.in'
)
  .trim()
  .toLowerCase()
  .replace(/^@/, '')
