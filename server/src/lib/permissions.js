/**
 * Access rules. This is the server-side twin of the frontend's
 * `src/lib/permissions.ts`; the server is the one that actually enforces them,
 * the website merely mirrors them to hide buttons.
 */

const STAFF_ROLES = ['ADMINISTRATOR', 'DEPARTMENT_OFFICER']
const OVERSIGHT_ROLES = ['ADMINISTRATOR']

export const isStaff = (role) => STAFF_ROLES.includes(role)
export const isComplainant = (role) => role === 'STUDENT' || role === 'TEACHER'
/** The Grievance Officer: sees every department. */
export const hasOversight = (role) => OVERSIGHT_ROLES.includes(role)
export const isDepartmentOfficer = (role) => role === 'DEPARTMENT_OFFICER'

/**
 * NORMAL       - any staff member handling the complaint.
 * CONFIDENTIAL - the Grievance Officer only.
 * ANONYMOUS    - nobody, ever.
 */
export function canSeeIdentity(role, privacy) {
  if (privacy === 'ANONYMOUS') return false
  if (privacy === 'CONFIDENTIAL') return hasOversight(role)
  return isStaff(role)
}

export function identityWithheldReason(role, privacy) {
  if (canSeeIdentity(role, privacy)) return undefined
  if (privacy === 'ANONYMOUS') {
    return 'This complaint was submitted anonymously. The identity is not available to investigation staff.'
  }
  if (privacy === 'CONFIDENTIAL') {
    return 'This complaint is confidential. The identity is held by the grievance cell only.'
  }
  return 'You are not authorised to view this identity.'
}

export const canSeeInternalNotes = (role) => isStaff(role)
export const canSeeRestrictedNotes = (role) => hasOversight(role)
export const canAddInternalNote = (role) => isStaff(role)
export const canAssign = (role) => hasOversight(role)
export const canChangePriority = (role) => isStaff(role)
export const canChangeStatus = (role) => isStaff(role)
export const canRecordOutcome = (role) => isStaff(role)
export const canConfirmMaliciousFinding = (role) => hasOversight(role)
export const canCloseComplaint = (role) => isStaff(role)
export const canViewAuditLogs = (role) => hasOversight(role)
export const canViewAnalytics = (role) => hasOversight(role)
export const canManageSettings = (role) => role === 'ADMINISTRATOR'

/** Whether a staff member may see a complaint from this block at all. */
export function canAccessDepartment(user, block) {
  if (hasOversight(user.role)) return true
  if (isDepartmentOfficer(user.role)) return block !== undefined && block !== null && user.officerBlock === block
  return false
}

/** A department officer loses the ability to act once they transfer a complaint. */
export function canActOnComplaint(user, complaint) {
  if (hasOversight(user.role)) return true
  if (isDepartmentOfficer(user.role)) {
    return canAccessDepartment(user, complaint.block) && !complaint.transfer
  }
  return false
}

export function canTransferComplaint(user, complaint) {
  return isDepartmentOfficer(user.role) && canActOnComplaint(user, complaint)
}
