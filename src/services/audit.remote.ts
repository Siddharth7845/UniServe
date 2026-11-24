import type { AuditFilters } from '@/services/audit.mock'
import { api, queryString } from '@/services/http'
import type { AuditLogEntry, Paginated, User } from '@/types'

export function listAuditLogs(
  _viewer: User,
  filters: AuditFilters = {},
): Promise<Paginated<AuditLogEntry>> {
  return api<Paginated<AuditLogEntry>>('GET', `/audit${queryString({ ...filters })}`)
}
