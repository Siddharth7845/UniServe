import { describe, expect, it } from 'vitest'

import {
  canAccessDepartment,
  canAccessPath,
  canActOnComplaint,
  canViewAnalytics,
  canTransferComplaint,
  canConfirmMaliciousFinding,
  canManageSettings,
  canSeeIdentity,
  canSeeInternalNotes,
  canSeeRestrictedNotes,
  canViewAuditLogs,
} from '@/lib/permissions'
import { ROLES } from '@/types'
import type { Role } from '@/types'

const STAFF: Role[] = ['ADMINISTRATOR']

describe('identity visibility', () => {
  it('never reveals an anonymous complainant, to any role at all', () => {
    /* This is the strongest promise the privacy step makes, so it is asserted
       across every role rather than just the ones we expect to be blocked. */
    ROLES.forEach((role) => {
      expect(canSeeIdentity(role, 'ANONYMOUS')).toBe(false)
    })
  })

  it('limits a confidential complainant to the oversight tier', () => {
    expect(canSeeIdentity('ADMINISTRATOR', 'CONFIDENTIAL')).toBe(true)
    expect(canSeeIdentity('ADMINISTRATOR', 'CONFIDENTIAL')).toBe(true)
    /* The department named in the complaint must not be able to look up who
       reported it. */
    expect(canSeeIdentity('STUDENT', 'CONFIDENTIAL')).toBe(false)
  })

  it('shows a normal complainant to any handling staff, but not to students', () => {
    STAFF.forEach((role) => {
      expect(canSeeIdentity(role, 'NORMAL')).toBe(true)
    })
    expect(canSeeIdentity('STUDENT', 'NORMAL')).toBe(false)
  })
})

describe('internal notes', () => {
  it('are staff-only', () => {
    expect(canSeeInternalNotes('STUDENT')).toBe(false)
    STAFF.forEach((role) => {
      expect(canSeeInternalNotes(role)).toBe(true)
    })
  })

  it('restricts the sensitive ones to the oversight tier', () => {
    expect(canSeeRestrictedNotes('ADMINISTRATOR')).toBe(true)
    expect(canSeeRestrictedNotes('ADMINISTRATOR')).toBe(true)
    expect(canSeeRestrictedNotes('STUDENT')).toBe(false)
    expect(canSeeRestrictedNotes('STUDENT')).toBe(false)
  })
})

describe('a malicious finding needs senior confirmation', () => {
  it('cannot be confirmed by the officer tier that usually records outcomes', () => {
    expect(canConfirmMaliciousFinding('STUDENT')).toBe(false)
    expect(canConfirmMaliciousFinding('ADMINISTRATOR')).toBe(true)
    expect(canConfirmMaliciousFinding('ADMINISTRATOR')).toBe(true)
  })
})

describe('route access', () => {
  it('keeps students out of every staff route', () => {
    const staffRoutes = [
      '/staff/dashboard',
      '/staff/complaints',
      '/staff/complaints/CMP-2026-00142',
      '/staff/audit',
      '/staff/settings',
    ]
    staffRoutes.forEach((path) => {
      expect(canAccessPath('STUDENT', path)).toBe(false)
    })
  })

  it('keeps staff out of student routes', () => {
    STAFF.forEach((role) => {
      expect(canAccessPath(role, '/student/complaints')).toBe(false)
    })
    expect(canAccessPath('STUDENT', '/student/complaints')).toBe(true)
  })

  it('reserves settings for the administrator', () => {
    expect(canAccessPath('ADMINISTRATOR', '/staff/settings')).toBe(true)
    expect(canAccessPath('STUDENT', '/staff/settings')).toBe(false)
    expect(canManageSettings('STUDENT')).toBe(false)
  })

  it('reserves the audit log for the oversight tier', () => {
    expect(canAccessPath('ADMINISTRATOR', '/staff/audit')).toBe(true)
    expect(canAccessPath('STUDENT', '/staff/audit')).toBe(false)
    expect(canViewAuditLogs('STUDENT')).toBe(false)
  })

  it('matches the most specific rule first, not merely the first /staff rule', () => {
    /* Ordering bug guard: if the generic /staff rule were matched first, a
       student would wrongly get into /staff/settings. */
    expect(canAccessPath('ADMINISTRATOR', '/staff/complaints')).toBe(true)
    expect(canAccessPath('STUDENT', '/staff/settings')).toBe(false)
  })
})

describe('teachers', () => {
  it('can use the complainant portal but no administration route', () => {
    expect(canAccessPath('TEACHER', '/student/complaints')).toBe(true)
    expect(canAccessPath('TEACHER', '/student/complaints/new')).toBe(true)
    ;[
      '/staff/dashboard',
      '/staff/complaints',
      '/staff/complaints/CMP-2026-00142/print',
      '/staff/audit',
      '/staff/settings',
    ].forEach((path) => {
      expect(canAccessPath('TEACHER', path)).toBe(false)
    })
  })

  it('cannot see identities or internal notes', () => {
    expect(canSeeIdentity('TEACHER', 'NORMAL')).toBe(false)
    expect(canSeeInternalNotes('TEACHER')).toBe(false)
    expect(canSeeRestrictedNotes('TEACHER')).toBe(false)
  })
})

describe('department officers', () => {
  const cse = { role: 'DEPARTMENT_OFFICER' as Role, officerBlock: 'CSE' as const }
  const grievance = { role: 'ADMINISTRATOR' as Role }

  it('can reach the operations portal but not settings or the audit log', () => {
    expect(canAccessPath('DEPARTMENT_OFFICER', '/staff/dashboard')).toBe(true)
    expect(canAccessPath('DEPARTMENT_OFFICER', '/staff/complaints')).toBe(true)
    expect(canAccessPath('DEPARTMENT_OFFICER', '/staff/settings')).toBe(false)
    expect(canAccessPath('DEPARTMENT_OFFICER', '/staff/audit')).toBe(false)
    expect(canAccessPath('DEPARTMENT_OFFICER', '/student/complaints')).toBe(false)
  })

  it('only sees their own department; the grievance officer sees all', () => {
    expect(canAccessDepartment(cse, 'CSE')).toBe(true)
    expect(canAccessDepartment(cse, 'ME')).toBe(false)
    expect(canAccessDepartment(cse, undefined)).toBe(false)
    expect(canAccessDepartment(grievance, 'ME')).toBe(true)
  })

  it('can act on and transfer their own complaints until they transfer them', () => {
    expect(canActOnComplaint(cse, { block: 'CSE' })).toBe(true)
    expect(canTransferComplaint(cse, { block: 'CSE' })).toBe(true)
    expect(canActOnComplaint(cse, { block: 'CSE', transfer: {} })).toBe(false)
    expect(canTransferComplaint(cse, { block: 'CSE', transfer: {} })).toBe(false)
    expect(canActOnComplaint(cse, { block: 'ME' })).toBe(false)
    expect(canTransferComplaint(grievance, { block: 'CSE' })).toBe(false)
    expect(canActOnComplaint(grievance, { block: 'CSE', transfer: {} })).toBe(true)
  })
})

describe('analytics access', () => {
  it('belongs to the grievance officer alone', () => {
    expect(canViewAnalytics('ADMINISTRATOR')).toBe(true)
    expect(canViewAnalytics('DEPARTMENT_OFFICER')).toBe(false)
    expect(canViewAnalytics('TEACHER')).toBe(false)
    expect(canViewAnalytics('STUDENT')).toBe(false)
    expect(canAccessPath('ADMINISTRATOR', '/staff/analytics')).toBe(true)
    expect(canAccessPath('DEPARTMENT_OFFICER', '/staff/analytics')).toBe(false)
  })
})
