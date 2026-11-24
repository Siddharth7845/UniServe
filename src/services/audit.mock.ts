import { canViewAuditLogs } from '@/lib/permissions'
import { ApiError, clone, request } from '@/services/client'
import { db } from '@/services/store'
import type { AuditLogEntry, Paginated, Role, User } from '@/types'

export interface AuditFilters {
  query?: string
  actorRole?: Role | 'ALL'
  /** Only entries that touched protected identity data. */
  sensitiveOnly?: boolean
  page?: number
  pageSize?: number
}

export async function listAuditLogs(
  viewer: User,
  filters: AuditFilters = {},
): Promise<Paginated<AuditLogEntry>> {
  return request(
    () => {
      if (!canViewAuditLogs(viewer.role)) {
        throw new ApiError('You do not have access to the audit log.', 403)
      }

      const { query, actorRole, sensitiveOnly, page = 1, pageSize = 25 } = filters

      const matched = db.auditLogs.filter((entry) => {
        if (actorRole && actorRole !== 'ALL' && entry.actorRole !== actorRole) return false
        if (sensitiveOnly && !entry.sensitive) return false
        if (query) {
          const needle = query.trim().toLowerCase()
          const haystack = `${entry.action} ${entry.entityRef} ${entry.summary}`.toLowerCase()
          if (!haystack.includes(needle)) return false
        }
        return true
      })

      const total = matched.length
      const totalPages = Math.max(1, Math.ceil(total / pageSize))
      const safePage = Math.min(Math.max(1, page), totalPages)
      const start = (safePage - 1) * pageSize

      return {
        items: clone(matched.slice(start, start + pageSize)),
        total,
        page: safePage,
        pageSize,
        totalPages,
      }
    },
    { scope: 'audit' },
  )
}
