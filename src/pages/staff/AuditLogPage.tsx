import { ScrollText, ShieldAlert } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { ErrorState } from '@/components/common/ErrorState'
import { PageHeader } from '@/components/layout/PageHeader'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { Pagination } from '@/components/ui/pagination'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/checkbox'
import { LoadingRegion, Skeleton } from '@/components/ui/skeleton'
import { userById } from '@/data/users'
import { useAsync } from '@/hooks/useAsync'
import { useCurrentUser } from '@/hooks/useAuth'
import { useDebounced } from '@/hooks/useDebounced'
import { APP_NAME, ROLE_META } from '@/lib/constants'
import { formatFull, relativeTime } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { listAuditLogs } from '@/services/audit'
import { ROLES } from '@/types'
import type { Role } from '@/types'

export function StaffAuditLogPage() {
  const user = useCurrentUser()

  useEffect(() => {
    document.title = `Audit logs · ${APP_NAME}`
  }, [])

  const [query, setQuery] = useState('')
  const [role, setRole] = useState<Role | 'ALL'>('ALL')
  const [sensitiveOnly, setSensitiveOnly] = useState(false)
  const [page, setPage] = useState(1)

  const debounced = useDebounced(query, 250)
  const filters = useMemo(
    () => ({ query: debounced || undefined, actorRole: role, sensitiveOnly, page, pageSize: 20 }),
    [debounced, role, sensitiveOnly, page],
  )

  const result = useAsync(() => listAuditLogs(user, filters), [user.id, JSON.stringify(filters)])
  const items = result.data?.items ?? []

  return (
    <div className="grid gap-5">
      <PageHeader
        title="Audit logs"
        description="Every action taken on a complaint, and every view of a protected identity. Read-only and never shown to students."
      />

      <div className="flex flex-wrap items-center gap-2">
        <Input
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setPage(1)
          }}
          placeholder="Search by action, reference or summary"
          aria-label="Search the audit log"
          className="min-w-[15rem] flex-1"
        />

        <Select
          value={role}
          onValueChange={(next) => {
            setRole(next as Role | 'ALL')
            setPage(1)
          }}
        >
          <SelectTrigger className="w-[12rem]" aria-label="Filter by role">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All roles</SelectItem>
            {ROLES.map((option) => (
              <SelectItem key={option} value={option}>
                {ROLE_META[option].label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <label className="flex cursor-pointer items-center gap-2.5 rounded-md border border-ink-200 bg-surface px-3 py-2 text-[12.5px] text-ink-700 shadow-xs">
          <Switch
            checked={sensitiveOnly}
            onCheckedChange={(checked) => {
              setSensitiveOnly(checked)
              setPage(1)
            }}
            aria-label="Show identity access only"
          />
          Identity access only
        </label>
      </div>

      {sensitiveOnly ? (
        <p className="flex gap-2.5 rounded-lg border border-warning-200 bg-warning-50 px-4 py-3 text-[12.5px] leading-relaxed text-warning-700">
          <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          Showing only entries where a protected identity was viewed or exported. These are the
          entries an audit review looks at first.
        </p>
      ) : null}

      {result.state === 'error' ? (
        <ErrorState error={result.error} onRetry={result.reload} context="the audit log" />
      ) : result.isFirstLoad ? (
        <Card>
          <LoadingRegion label="Loading the audit log" className="divide-y divide-ink-100">
            {Array.from({ length: 8 }).map((_, index) => (
              <div key={index} className="flex gap-3 px-4 py-3">
                <Skeleton className="size-7 rounded-full" />
                <div className="flex-1">
                  <Skeleton className="h-3.5 w-[55%]" />
                  <Skeleton className="mt-2 h-3 w-[75%]" />
                </div>
                <Skeleton className="h-3 w-24" />
              </div>
            ))}
          </LoadingRegion>
        </Card>
      ) : items.length === 0 ? (
        <EmptyState
          icon={ScrollText}
          title="No matching entries"
          description="Try a different search term, or clear the role and identity filters."
        />
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-ink-100">
            {items.map((entry) => {
              const actor = userById.get(entry.actorId)

              return (
                <li
                  key={entry.id}
                  className={cn(
                    'flex flex-wrap items-start gap-3 px-4 py-3',
                    entry.sensitive && 'bg-warning-50/40',
                  )}
                >
                  <Avatar
                    initials={actor?.initials ?? '··'}
                    size="sm"
                    tone="muted"
                    className="mt-0.5"
                  />

                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="text-[13px] font-medium text-ink-900">
                        {actor?.name ?? 'Unknown actor'}
                      </span>
                      <span className="text-[11.5px] text-ink-400">
                        {ROLE_META[entry.actorRole].label}
                      </span>
                      {entry.sensitive ? (
                        <Badge tone="warning" size="sm">
                          Identity access
                        </Badge>
                      ) : null}
                    </p>
                    <p className="mt-0.5 text-[12.5px] leading-relaxed text-ink-600">
                      {entry.summary}
                    </p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] text-ink-400">
                      <code className="rounded-xs bg-ink-100 px-1.5 py-0.5 font-mono">
                        {entry.action}
                      </code>
                      <span className="font-mono tabular-nums">{entry.entityRef}</span>
                      {entry.ip ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{entry.ip}</span>
                        </>
                      ) : null}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-[11.5px] text-ink-500">{relativeTime(entry.at)}</p>
                    <p className="mt-0.5 text-[11px] text-ink-400 tabular-nums">
                      {formatFull(entry.at)}
                    </p>
                  </div>
                </li>
              )
            })}
          </ul>

          {result.data ? (
            <Pagination
              page={result.data.page}
              pageSize={result.data.pageSize}
              total={result.data.total}
              totalPages={result.data.totalPages}
              onPageChange={setPage}
              itemLabel="entries"
            />
          ) : null}
        </Card>
      )}
    </div>
  )
}
