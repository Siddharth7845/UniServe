/**
 * Deadline and reopening rules. Mirrors `src/lib/deadlines.ts` on the website;
 * keep the numbers the same in both places.
 */
import { CATEGORIES, departmentById } from './constants.js'

/** Hours for a first response, then for a resolution, by block. */
export const BLOCK_RESPONSE_WINDOWS = {
  CSE: { firstResponse: 24, resolution: 96 },
  APPLIED_SCIENCE: { firstResponse: 24, resolution: 96 },
  EE_ECE: { firstResponse: 24, resolution: 96 },
  ME: { firstResponse: 24, resolution: 96 },
  CE: { firstResponse: 24, resolution: 96 },
  WORKSHOP: { firstResponse: 24, resolution: 96 },
  HOSTEL: { firstResponse: 24, resolution: 72 },
}
/** Harassment and safety, whatever the block. */
export const SENSITIVE_RESPONSE_WINDOW = { firstResponse: 12, resolution: 72 }
/** Complaints with no block (older records). */
export const DEFAULT_RESPONSE_WINDOW = { firstResponse: 48, resolution: 120 }

/** A resolved complaint can be reopened this many times, within this many days of the outcome. */
export const REOPEN_POLICY = { windowDays: 14, maxReopens: 2 }
/** A resolved complaint the complainant has not answered is closed after this many days. */
export const AUTO_CLOSE_AFTER_DAYS = 7
/** Handlers are reminded this many hours before a deadline. */
export const DUE_SOON_HOURS = 6
/** Fresh window the Grievance Officer gets when a missed deadline is passed up to them. */
export const ESCALATION_WINDOW_HOURS = 24

const HOUR = 3_600_000
const DAY = 24 * HOUR

/** Which window applies to this complaint right now. */
export function responseWindowFor(complaint) {
  if (complaint.assignedDepartmentId) {
    const department = departmentById.get(complaint.assignedDepartmentId)
    if (department) return { firstResponse: department.firstResponseSla, resolution: department.resolutionSla }
  }
  if (CATEGORIES[complaint.category]?.sensitive) return SENSITIVE_RESPONSE_WINDOW
  if (complaint.block && BLOCK_RESPONSE_WINDOWS[complaint.block]) return BLOCK_RESPONSE_WINDOWS[complaint.block]
  return DEFAULT_RESPONSE_WINDOW
}

/** Starts the clock: the first response is due one first-response window from `at`. */
export function startClock(complaint, at = new Date()) {
  complaint.clockStartedAt = at.toISOString()
  complaint.firstRespondedAt = undefined
  complaint.dueAt = new Date(at.getTime() + responseWindowFor(complaint).firstResponse * HOUR).toISOString()
  complaint.firstResponseDueAt = complaint.dueAt
}

/**
 * Call when staff do something the complainant can see. The first time, the
 * deadline moves from "first response" to "resolution", counted from when the
 * clock started (arrival, reassignment or reopening).
 */
export function markFirstResponse(complaint, at = new Date()) {
  if (complaint.firstRespondedAt) return
  complaint.firstRespondedAt = at.toISOString()
  const start = new Date(complaint.clockStartedAt ?? complaint.submittedAt).getTime()
  complaint.dueAt = new Date(start + responseWindowFor(complaint).resolution * HOUR).toISOString()
}

/** Whether the complainant may ask for a further review now, and if not, why. */
export function reopenEligibility(complaint, now = Date.now()) {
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
