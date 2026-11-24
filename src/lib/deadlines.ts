/**
 * Deadline and reopening rules. Mirrors `server/src/lib/deadlines.js`; keep the
 * numbers the same in both places.
 */
import { departmentById } from '@/data/departments'
import { BLOCK_META, CATEGORY_META } from '@/lib/constants'
import type { BlockId, Complaint } from '@/types'

export interface ResponseWindow {
  /** Hours allowed for the first response the complainant can see. */
  firstResponse: number
  /** Hours allowed for an outcome, counted from when the clock started. */
  resolution: number
}

export const BLOCK_RESPONSE_WINDOWS: Record<BlockId, ResponseWindow> = {
  CSE: { firstResponse: 24, resolution: 96 },
  APPLIED_SCIENCE: { firstResponse: 24, resolution: 96 },
  EE_ECE: { firstResponse: 24, resolution: 96 },
  ME: { firstResponse: 24, resolution: 96 },
  CE: { firstResponse: 24, resolution: 96 },
  WORKSHOP: { firstResponse: 24, resolution: 96 },
  HOSTEL: { firstResponse: 24, resolution: 72 },
}
/** Harassment and safety, whatever the block. */
export const SENSITIVE_RESPONSE_WINDOW: ResponseWindow = { firstResponse: 12, resolution: 72 }
/** Complaints with no block. */
export const DEFAULT_RESPONSE_WINDOW: ResponseWindow = { firstResponse: 48, resolution: 120 }

export const REOPEN_POLICY = { windowDays: 14, maxReopens: 2 } as const
export const AUTO_CLOSE_AFTER_DAYS = 7
export const DUE_SOON_HOURS = 6

const HOUR = 3_600_000
const DAY = 24 * HOUR

/** Rows for the Settings page, in display order. */
export const RESPONSE_WINDOW_ROWS: { label: string; window: ResponseWindow }[] = [
  ...(Object.keys(BLOCK_RESPONSE_WINDOWS) as BlockId[]).map((block) => ({
    label: BLOCK_META[block].label,
    window: BLOCK_RESPONSE_WINDOWS[block],
  })),
  { label: 'Harassment, ragging and safety (any block)', window: SENSITIVE_RESPONSE_WINDOW },
]

type Clocked = Pick<
  Complaint,
  | 'category'
  | 'block'
  | 'assignedDepartmentId'
  | 'submittedAt'
  | 'clockStartedAt'
  | 'firstRespondedAt'
  | 'firstResponseDueAt'
  | 'dueAt'
>

export function responseWindowFor(complaint: Pick<Complaint, 'category' | 'block' | 'assignedDepartmentId'>): ResponseWindow {
  if (complaint.assignedDepartmentId) {
    const department = departmentById.get(complaint.assignedDepartmentId)
    if (department) {
      return { firstResponse: department.firstResponseSla, resolution: department.resolutionSla }
    }
  }
  if (CATEGORY_META[complaint.category].sensitive) return SENSITIVE_RESPONSE_WINDOW
  if (complaint.block) return BLOCK_RESPONSE_WINDOWS[complaint.block]
  return DEFAULT_RESPONSE_WINDOW
}

/** Starts the clock: the first response is due one first-response window from `at`. */
export function startClock(complaint: Clocked, at: Date = new Date()): void {
  complaint.clockStartedAt = at.toISOString()
  complaint.firstRespondedAt = undefined
  complaint.dueAt = new Date(at.getTime() + responseWindowFor(complaint).firstResponse * HOUR).toISOString()
  complaint.firstResponseDueAt = complaint.dueAt
}

/** The first visible staff action moves the deadline to the resolution window. */
export function markFirstResponse(complaint: Clocked, at: Date = new Date()): void {
  if (complaint.firstRespondedAt) return
  complaint.firstRespondedAt = at.toISOString()
  const start = new Date(complaint.clockStartedAt ?? complaint.submittedAt).getTime()
  complaint.dueAt = new Date(start + responseWindowFor(complaint).resolution * HOUR).toISOString()
}

export type ReopenEligibility =
  | { allowed: true; until?: string; remaining: number }
  | { allowed: false; reason: string }

export function reopenEligibility(
  complaint: Pick<Complaint, 'status' | 'reopenCount' | 'resolvedAt' | 'closedAt'>,
  now: number = Date.now(),
): ReopenEligibility {
  if (complaint.status !== 'RESOLVED' && complaint.status !== 'CLOSED') {
    return { allowed: false, reason: 'A review can only be requested once a complaint is resolved.' }
  }
  const used = complaint.reopenCount ?? 0
  if (used >= REOPEN_POLICY.maxReopens) {
    return {
      allowed: false,
      reason: `This complaint has already been reopened ${REOPEN_POLICY.maxReopens} times. If the problem continues, please submit a new complaint.`,
    }
  }
  const since = complaint.resolvedAt ?? complaint.closedAt
  const until = since ? new Date(new Date(since).getTime() + REOPEN_POLICY.windowDays * DAY) : undefined
  if (until && until.getTime() < now) {
    return {
      allowed: false,
      reason: `Reviews can be requested up to ${REOPEN_POLICY.windowDays} days after the outcome. If the problem has come back, please submit a new complaint.`,
    }
  }
  return { allowed: true, until: until?.toISOString(), remaining: REOPEN_POLICY.maxReopens - used }
}
