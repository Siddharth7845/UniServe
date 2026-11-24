import { auditLogs as seedAudit } from '@/data/auditLogs'
import { complaints as seedComplaints } from '@/data/complaints'
import { notifications as seedNotifications } from '@/data/notifications'
import { users as seedUsers } from '@/data/users'
import type { AuditLogEntry, Complaint, Notification, User } from '@/types'

/**
 * In-memory database for the prototype.
 *
 * Seed data is copied once so that writes made during a session (submitting a
 * complaint, replying, assigning) persist until reload, exactly as they would
 * against a real API.
 */
export const db = {
  complaints: structuredClone(seedComplaints) as Complaint[],
  notifications: structuredClone(seedNotifications) as Notification[],
  auditLogs: structuredClone(seedAudit) as AuditLogEntry[],
  users: structuredClone(seedUsers) as User[],
  /** Next complaint number. The first complaint filed is CMP-<year>-00001. */
  nextReferenceNumber: 1,
}

export function nextReference(): string {
  const year = new Date().getFullYear()
  const number = db.nextReferenceNumber
  db.nextReferenceNumber += 1
  return `CMP-${year}-${number.toString().padStart(5, '0')}`
}

export function findComplaint(idOrReference: string): Complaint | undefined {
  return db.complaints.find(
    (complaint) => complaint.id === idOrReference || complaint.reference === idOrReference,
  )
}

let sequence = 0
/** Monotonic id for records created during the session. */
export function newId(prefix: string): string {
  sequence += 1
  return `${prefix}-${Date.now().toString(36)}-${sequence}`
}
