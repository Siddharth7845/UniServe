import { USE_API } from '@/config'
import * as mock from '@/services/audit.mock'
import * as remote from '@/services/audit.remote'

export type { AuditFilters } from '@/services/audit.mock'

export const listAuditLogs = USE_API ? remote.listAuditLogs : mock.listAuditLogs
