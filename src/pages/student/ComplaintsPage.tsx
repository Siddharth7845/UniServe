import { CheckCircle2, FileSearch, FilePlus2, Inbox, ListChecks, Plus, SearchX } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import { ComplaintTable } from '@/components/complaints/ComplaintTable'
import { FilterBar, emptyFilters, filtersToQuery } from '@/components/complaints/FilterBar'
import type { FilterValues } from '@/components/complaints/FilterBar'
import { ErrorState } from '@/components/common/ErrorState'
import { StatsCard, StatsCardSkeleton } from '@/components/dashboard/StatsCard'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { Pagination } from '@/components/ui/pagination'
import { LoadingRegion, Skeleton } from '@/components/ui/skeleton'
import { useAsync } from '@/hooks/useAsync'
import { useCurrentUser } from '@/hooks/useAuth'
import { useDebounced } from '@/hooks/useDebounced'
import { APP_NAME } from '@/lib/constants'
import { getStudentStats, listComplaints } from '@/services/complaints'
import type { ComplaintStatus } from '@/types'

const QUICK_STATUSES: (ComplaintStatus | 'ALL')[] = [
  'ALL',
  'SUBMITTED',
  'UNDER_REVIEW',
  'INVESTIGATION',
  'ACTION_REQUIRED',
  'RESOLVED',
  'REOPENED',
  'CLOSED',
]

export function StudentComplaintsPage() {
  const user = useCurrentUser()
  const [searchParams] = useSearchParams()

  useEffect(() => {
    document.title = `My complaints · ${APP_NAME}`
  }, [])

  /* A status can arrive from a dashboard tile link. */
  const initialStatus = searchParams.get('status') as ComplaintStatus | null

  const [filters, setFilters] = useState<FilterValues>({
    ...emptyFilters,
    status: initialStatus ?? 'ALL',
  })
  const [page, setPage] = useState(1)

  const debouncedQuery = useDebounced(filters.query, 250)
  const query = useMemo(
    () => filtersToQuery({ ...filters, query: debouncedQuery }),
    [filters, debouncedQuery],
  )

  const result = useAsync(
    () => listComplaints(user, { ...query, page, pageSize: 10 }),
    [user.id, JSON.stringify(query), page],
  )

  /* Counts are for the student's whole set, so they are loaded once and do not
     move when a filter narrows the table below them. */
  const stats = useAsync(() => getStudentStats(user), [user.id])

  /* Any filter change returns to the first page. */
  const updateFilters = (next: FilterValues) => {
    setFilters(next)
    setPage(1)
  }

  const items = result.data?.items ?? []
  const isFiltered = JSON.stringify(filters) !== JSON.stringify(emptyFilters)

  return (
    <div className="grid gap-6">
      <PageHeader
        title="My complaints"
        description="Track every concern you’ve submitted."
        actions={
          <Button asChild variant="primary">
            <Link to="/student/complaints/new">
              <Plus aria-hidden="true" />
              Submit a complaint
            </Link>
          </Button>
        }
      />

      {stats.state === 'error' ? null : !stats.data ? (
        <LoadingRegion
          label="Loading your complaint summary"
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          {Array.from({ length: 4 }).map((_, index) => (
            <StatsCardSkeleton key={index} />
          ))}
        </LoadingRegion>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatsCard label="Total complaints" value={stats.data.total} icon={ListChecks} />
          <StatsCard
            label="Under review"
            value={stats.data.underReview}
            icon={Inbox}
            hint="Being screened and routed"
          />
          <StatsCard
            label="In progress"
            value={stats.data.inProgress}
            icon={FileSearch}
            hint="Assigned and being worked on"
          />
          <StatsCard
            label="Resolved"
            value={stats.data.resolved}
            icon={CheckCircle2}
            tone="success"
          />
        </div>
      )}

      <FilterBar
        value={filters}
        onChange={updateFilters}
        quickStatuses={QUICK_STATUSES}
        resultCount={result.data?.total}
      />

      {result.state === 'error' ? (
        <ErrorState error={result.error} onRetry={result.reload} context="your complaints" />
      ) : result.isFirstLoad ? (
        <Card>
          <LoadingRegion label="Loading your complaints" className="p-4">
            <Skeleton className="h-3 w-full" />
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="mt-4 flex items-center gap-4">
                <Skeleton className="h-3.5 w-28" />
                <Skeleton className="h-3.5 flex-1" />
                <Skeleton className="h-5 w-24 rounded-full" />
                <Skeleton className="h-3.5 w-20" />
              </div>
            ))}
          </LoadingRegion>
        </Card>
      ) : items.length === 0 ? (
        isFiltered ? (
          <EmptyState
            icon={SearchX}
            title="No complaints match these filters"
            description="Try clearing a filter or searching for a different word. Your complaint reference always works as a search term."
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  updateFilters(emptyFilters)
                }}
              >
                Clear filters
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={FilePlus2}
            title="No complaints yet"
            description="You haven’t submitted any complaints. If something on campus needs attention, we’re here to help."
            action={
              <Button asChild variant="primary">
                <Link to="/student/complaints/new">
                  <Plus aria-hidden="true" />
                  Submit a complaint
                </Link>
              </Button>
            }
          />
        )
      ) : (
        <Card className="overflow-hidden">
          <ComplaintTable complaints={items} variant="student" />
          {result.data ? (
            <Pagination
              page={result.data.page}
              pageSize={result.data.pageSize}
              total={result.data.total}
              totalPages={result.data.totalPages}
              onPageChange={setPage}
            />
          ) : null}
        </Card>
      )}
    </div>
  )
}
