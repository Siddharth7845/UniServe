import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FolderOpen,
  Inbox,
  Timer,
  TrendingUp,
} from 'lucide-react'
import { useEffect } from 'react'
import { Link } from 'react-router-dom'

import { ComplaintTable } from '@/components/complaints/ComplaintTable'
import { DepartmentOverview } from '@/components/dashboard/DepartmentOverview'
import { StatsCard, StatsCardSkeleton } from '@/components/dashboard/StatsCard'
import { ErrorState } from '@/components/common/ErrorState'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingRegion, Skeleton } from '@/components/ui/skeleton'
import { useAsync } from '@/hooks/useAsync'
import { useCurrentUser } from '@/hooks/useAuth'
import { APP_NAME, BLOCK_META, ROLE_META, STATUS_META } from '@/lib/constants'
import { formatDuration } from '@/lib/dates'
import { hasOversight } from '@/lib/permissions'
import { getDepartmentOverview, getStaffStats, listComplaints } from '@/services/complaints'

export function StaffDashboardPage() {
  const user = useCurrentUser()

  useEffect(() => {
    document.title = `Overview · ${APP_NAME}`
  }, [])

  const stats = useAsync(() => getStaffStats(user), [user.id])
  const overview = useAsync(
    () => (hasOversight(user.role) ? getDepartmentOverview(user) : Promise.resolve([])),
    [user.id],
  )
  const queue = useAsync(() => listComplaints(user, { pageSize: 8, sort: 'due' }), [user.id])

  /* Resolved complaints are still "open" in lifecycle terms — they are waiting
     on the student to confirm — but they need nothing from staff, and their
     long-past deadlines would sort them to the top of this queue. */
  const needsAttention = (queue.data?.items ?? []).filter(
    (complaint) => STATUS_META[complaint.status].open && complaint.status !== 'RESOLVED',
  )

  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Overview"
        description={`${
          hasOversight(user.role)
            ? 'All departments'
            : user.officerBlock
              ? `${BLOCK_META[user.officerBlock].label} department`
              : 'Your department'
        } · ${today}`}
        actions={
          <div className="flex flex-wrap gap-2">
            {hasOversight(user.role) ? (
              <Button asChild variant="secondary" size="sm">
                <Link to="/staff/analytics">Analytics</Link>
              </Button>
            ) : null}
            <Button asChild variant="secondary" size="sm">
              <Link to="/staff/assigned">My assignments</Link>
            </Button>
            <Button asChild variant="primary" size="sm">
              <Link to="/staff/complaints">Open the queue</Link>
            </Button>
          </div>
        }
      />

      {/* ------------------------------------------------------- metrics */}
      {stats.state === 'error' ? (
        <ErrorState error={stats.error} onRetry={stats.reload} context="your metrics" />
      ) : stats.isFirstLoad || !stats.data ? (
        <LoadingRegion
          label="Loading queue metrics"
          className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-6"
        >
          {Array.from({ length: 6 }).map((_, index) => (
            <StatsCardSkeleton key={index} />
          ))}
        </LoadingRegion>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          <StatsCard
            label="Open"
            value={stats.data.open}
            icon={FolderOpen}
            to="/staff/complaints"
          />
          <StatsCard label="Due today" value={stats.data.dueToday} icon={Clock} />
          <StatsCard
            label="Overdue"
            value={stats.data.overdue}
            icon={AlertTriangle}
            tone="danger"
            emphasis={stats.data.overdue > 0}
          />
          <StatsCard
            label="High + critical"
            value={stats.data.highPriority}
            icon={TrendingUp}
            tone="warning"
            emphasis={stats.data.highPriority > 0}
          />
          <StatsCard
            label="Resolved this week"
            value={stats.data.resolvedThisWeek}
            icon={CheckCircle2}
            tone="success"
          />
          <StatsCard
            label="Avg resolution"
            /* Nothing resolved yet is "no figure", not "0 min". */
            value={
              stats.data.avgResolutionHours > 0
                ? formatDuration(stats.data.avgResolutionHours)
                : '—'
            }
            icon={Timer}
          />
        </div>
      )}

      {/* ------------------------------------- progress by department */}
      {hasOversight(user.role) && overview.data && overview.data.length > 0 ? (
        <section className="min-w-0">
          <h2 className="mb-3 text-[15px] font-semibold text-ink-900">Progress by department</h2>
          <DepartmentOverview rows={overview.data} />
        </section>
      ) : null}

      {/* ------------------------------------------- unassigned callout */}
      {stats.data && stats.data.unassigned > 0 && hasOversight(user.role) ? (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-info-200 bg-info-50 px-4 py-3">
          <Inbox className="size-4 shrink-0 text-info-600" aria-hidden="true" />
          <p className="min-w-0 flex-1 text-[13px] text-info-700">
            <span className="font-semibold">
              {stats.data.unassigned} {stats.data.unassigned === 1 ? 'complaint' : 'complaints'}
            </span>{' '}
            {stats.data.unassigned === 1 ? 'has' : 'have'} not been routed to a department yet.
          </p>
          <Button asChild size="sm" variant="secondary">
            <Link to="/staff/complaints?status=SUBMITTED">Screen them</Link>
          </Button>
        </div>
      ) : null}

      {/* ------------------------------------------------ needs attention */}
      <section className="min-w-0">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-ink-900">Needs attention</h2>
            <p className="mt-0.5 text-[12.5px] text-ink-500">
              Sorted by deadline. Overdue items appear first.
            </p>
          </div>
          <Link
            to="/staff/complaints"
            className="rounded-xs text-[12.5px] font-medium text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
          >
            View all complaints →
          </Link>
        </div>

        {queue.state === 'error' ? (
          <ErrorState error={queue.error} onRetry={queue.reload} context="the queue" />
        ) : queue.isFirstLoad ? (
          <Card>
            <LoadingRegion label="Loading the queue" className="p-4">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="mt-3 flex items-center gap-4 first:mt-0">
                  <Skeleton className="h-3.5 w-24" />
                  <Skeleton className="h-3.5 flex-1" />
                  <Skeleton className="h-5 w-20 rounded-full" />
                  <Skeleton className="h-3.5 w-24" />
                  <Skeleton className="h-3.5 w-12" />
                </div>
              ))}
            </LoadingRegion>
          </Card>
        ) : needsAttention.length === 0 ? (
          <EmptyState
            icon={CheckCircle2}
            compact
            title="Nothing needs attention"
            description={
              hasOversight(user.role)
                ? 'Every open complaint is inside its deadline. New submissions will appear here as they arrive.'
                : 'Your department has no complaints inside the warning window right now.'
            }
          />
        ) : (
          <Card className="overflow-hidden">
            <ComplaintTable complaints={needsAttention} variant="staff" />
          </Card>
        )}
      </section>

      <p className="text-[11.5px] text-ink-400">
        Signed in as {user.name} · {ROLE_META[user.role].label}. You see only the complaints your
        role is entitled to handle.
      </p>
    </div>
  )
}
