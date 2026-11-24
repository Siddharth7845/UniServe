import type { AuditLogEntry } from '@/types'

/** The audit trail is written by real actions, never seeded. */
export const auditLogs: AuditLogEntry[] = []
