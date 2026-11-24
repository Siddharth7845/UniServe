import type { BlockId, PrivacyMode, Role, User } from '@/types'

/**
 * Access rules, kept in one place so the UI and the (future) API can agree.
 *
 * The guiding rule: the interface must never reveal an identity, an internal
 * note or an audit trail to someone who is not entitled to it — not even
 * momentarily while data is loading.
 */

const STAFF_ROLES: Role[] = ['ADMINISTRATOR', 'DEPARTMENT_OFFICER']

const OVERSIGHT_ROLES: Role[] = ['ADMINISTRATOR']

export function isStaff(role: Role): boolean {
  return STAFF_ROLES.includes(role)
}

export function isStudent(role: Role): boolean {
  return role === 'STUDENT'
}

/** Anyone who raises complaints: students and teachers share one portal. */
export function isComplainant(role: Role): boolean {
  return role === 'STUDENT' || role === 'TEACHER'
}

/** The Grievance Officer — the oversight tier that sees every department. */
export function hasOversight(role: Role): boolean {
  return OVERSIGHT_ROLES.includes(role)
}

/**
 * Whether a viewer may see who submitted a complaint.
 *
 * NORMAL        — any staff member handling the complaint.
 * CONFIDENTIAL  — the oversight tier only, so the department or person named in
 *                 the complaint cannot look the student up.
 * ANONYMOUS     — nobody. The identity is never surfaced in this interface,
 *                 for any role. That is the promise the privacy step makes.
 */
export function canSeeIdentity(role: Role, privacy: PrivacyMode): boolean {
  if (privacy === 'ANONYMOUS') return false
  if (privacy === 'CONFIDENTIAL') return hasOversight(role)
  return isStaff(role)
}

/** Explains, in student-safe language, why an identity is not shown. */
export function identityWithheldReason(role: Role, privacy: PrivacyMode): string | undefined {
  if (canSeeIdentity(role, privacy)) return undefined
  if (privacy === 'ANONYMOUS') {
    return 'This complaint was submitted anonymously. The identity is not available to investigation staff.'
  }
  if (privacy === 'CONFIDENTIAL') {
    return 'This complaint is confidential. The identity is held by the grievance cell only.'
  }
  return 'You are not authorised to view this identity.'
}

/** Internal notes are staff-only, always. */
export function canSeeInternalNotes(role: Role): boolean {
  return isStaff(role)
}

/** Restricted notes carry welfare or disciplinary detail. */
export function canSeeRestrictedNotes(role: Role): boolean {
  return hasOversight(role)
}

export function canAddInternalNote(role: Role): boolean {
  return isStaff(role)
}

export function canAssign(role: Role): boolean {
  return hasOversight(role)
}

export function canChangePriority(role: Role): boolean {
  return isStaff(role)
}

export function canChangeStatus(role: Role): boolean {
  return isStaff(role)
}

export function canRecordOutcome(role: Role): boolean {
  return isStaff(role)
}

/** The "malicious / fabricated" finding needs a second, senior pair of eyes. */
export function canConfirmMaliciousFinding(role: Role): boolean {
  return hasOversight(role)
}

export function canCloseComplaint(role: Role): boolean {
  return isStaff(role)
}

export function canViewAuditLogs(role: Role): boolean {
  return hasOversight(role)
}

/** Analytics are for the Grievance Officer only. */
export function canViewAnalytics(role: Role): boolean {
  return hasOversight(role)
}

export function canManageSettings(role: Role): boolean {
  return role === 'ADMINISTRATOR'
}

/* ------------------------------------------------------ department scoping */

export function isDepartmentOfficer(role: Role): boolean {
  return role === 'DEPARTMENT_OFFICER'
}

/**
 * Whether a staff member may see a complaint from this department at all.
 * The Grievance Officer sees every department; a department officer sees only
 * their own block.
 */
export function canAccessDepartment(
  user: Pick<User, 'role' | 'officerBlock'>,
  block: BlockId | undefined,
): boolean {
  if (hasOversight(user.role)) return true
  if (isDepartmentOfficer(user.role)) return block !== undefined && user.officerBlock === block
  return false
}

/**
 * Whether a staff member may act on a complaint (reply, change status, close).
 * Once a department officer has transferred a complaint it is the Grievance
 * Officer's to handle; the department officer keeps read-only access.
 */
export function canActOnComplaint(
  user: Pick<User, 'role' | 'officerBlock'>,
  complaint: { block?: BlockId; transfer?: unknown },
): boolean {
  if (hasOversight(user.role)) return true
  if (isDepartmentOfficer(user.role)) {
    return canAccessDepartment(user, complaint.block) && !complaint.transfer
  }
  return false
}

/** Only a department officer can transfer, and only their own untransferred complaints. */
export function canTransferComplaint(
  user: Pick<User, 'role' | 'officerBlock'>,
  complaint: { block?: BlockId; transfer?: unknown },
): boolean {
  return isDepartmentOfficer(user.role) && canActOnComplaint(user, complaint)
}

/* ------------------------------------------------------- route protection */

/** Roles allowed on each staff route, checked by `ProtectedRoute`. */
export const ROUTE_ACCESS: { pattern: RegExp; allow: (role: Role) => boolean }[] = [
  { pattern: /^\/student(\/|$)/, allow: isComplainant },
  { pattern: /^\/staff\/settings(\/|$)/, allow: canManageSettings },
  { pattern: /^\/staff\/audit(\/|$)/, allow: canViewAuditLogs },
  { pattern: /^\/staff\/analytics(\/|$)/, allow: canViewAnalytics },
  { pattern: /^\/staff\/reports(\/|$)/, allow: canViewAnalytics },
  { pattern: /^\/staff(\/|$)/, allow: isStaff },
]

export function canAccessPath(role: Role, path: string): boolean {
  const rule = ROUTE_ACCESS.find((entry) => entry.pattern.test(path))
  return rule ? rule.allow(role) : true
}
