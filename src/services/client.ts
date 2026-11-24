import { delay } from '@/lib/utils'

/**
 * Mock transport.
 *
 * Every service call goes through `request()`, which simulates network latency
 * and (optionally) failure. Replacing this one function with `fetch` is the
 * whole job of connecting a real REST API later — nothing else in the app
 * knows where data comes from.
 */

export interface RequestOptions {
  /** Simulated latency window in ms. */
  latency?: [number, number]
  /** Label used by the failure-injection switch below. */
  scope?: string
}

/** How long a mock call should take: fast enough to feel real, slow enough to show skeletons. */
const DEFAULT_LATENCY: [number, number] = [220, 480]

/**
 * Failure injection for demoing error states without touching code.
 * Append `?fail=complaints` (or `?fail=all`) to the URL.
 */
function shouldFail(scope?: string): boolean {
  if (typeof window === 'undefined') return false
  const param = new URLSearchParams(window.location.search).get('fail')
  if (!param) return false
  const targets = param.split(',').map((value) => value.trim())
  return targets.includes('all') || (scope !== undefined && targets.includes(scope))
}

export class ApiError extends Error {
  status: number

  constructor(message: string, status = 500) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export async function request<T>(
  produce: () => T,
  options: RequestOptions = {},
): Promise<T> {
  const [min, max] = options.latency ?? DEFAULT_LATENCY
  await delay(min + Math.random() * (max - min))

  if (shouldFail(options.scope)) {
    throw new ApiError('Simulated request failure', 503)
  }

  return produce()
}

/** Deep clone so callers can never mutate the store by accident. */
export function clone<T>(value: T): T {
  return structuredClone(value)
}

/* ------------------------------------------------------- change broadcast */

type Listener = () => void
const listeners = new Set<Listener>()

/** Subscribe to store mutations, e.g. to keep the notification count live. */
export function onStoreChange(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Called by services after any write. */
export function notifyStoreChange(): void {
  listeners.forEach((listener) => {
    listener()
  })
}
