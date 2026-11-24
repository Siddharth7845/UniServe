import { AlertTriangle, BarChart3, CheckCircle2, FileText, FolderOpen, Inbox } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useEffect } from 'react'
import type { ReactNode } from 'react'

import { ErrorState } from '@/components/common/ErrorState'
import {
  DepartmentPerformanceTable,
  HotspotList,
  PerformanceFigures,
  SatisfactionTrend,
} from '@/components/dashboard/Performance'
import { StatsCard, StatsCardSkeleton } from '@/components/dashboard/StatsCard'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card, CardContent, SectionLabel } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingRegion } from '@/components/ui/skeleton'
import { useAsync } from '@/hooks/useAsync'
import { useCurrentUser } from '@/hooks/useAuth'
import { APP_NAME } from '@/lib/constants'
import { formatDuration } from '@/lib/dates'
import { getAnalytics } from '@/services/complaints'
import type { AnalyticsCount, ComplaintAnalytics } from '@/types'

/**
 * Complaint analytics for the Grievance Officer. Plain numbers, a few
 * sentences that say what they mean, and simple bars — no jargon.
 */
export function StaffAnalyticsPage() {
  const user = useCurrentUser()

  useEffect(() => {
    document.title = `Analytics · ${APP_NAME}`
  }, [])

  const result = useAsync(() => getAnalytics(user), [user.id])
  const data = result.data

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Analytics"
        description="A simple summary of complaints across every department."
        actions={
          <Button asChild variant="secondary" size="sm">
            <Link to="/staff/reports/monthly">
              <FileText aria-hidden="true" />
              Monthly report
            </Link>
          </Button>
        }
      />

      {result.state === 'error' ? (
        <ErrorState error={result.error} onRetry={result.reload} context="the analytics" />
      ) : result.isFirstLoad || !data ? (
        <LoadingRegion
          label="Loading analytics"
          className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4"
        >
          {Array.from({ length: 4 }).map((_, index) => (
            <StatsCardSkeleton key={index} />
          ))}
        </LoadingRegion>
      ) : data.total === 0 ? (
        <EmptyState
          icon={Inbox}
          title="No complaints yet"
          description="Charts appear here as soon as the first complaint is submitted."
        />
      ) : (
        <Analytics data={data} />
      )}
    </div>
  )
}

function Analytics({ data }: { data: ComplaintAnalytics }) {
  const topIssue = data.topIssues[0]
  const busiest = data.byDepartment[0]

  /* The summary is plain sentences, so nobody has to read a chart to get the point. */
  const summary: string[] = [
    `There ${data.total === 1 ? 'is' : 'are'} ${data.total} ${
      data.total === 1 ? 'complaint' : 'complaints'
    } in total, and ${data.open} ${data.open === 1 ? 'is' : 'are'} still open.`,
  ]
  if (topIssue) {
    summary.push(
      `The most frequent complaint is “${topIssue.label}”, with ${topIssue.count} of ${data.total}.`,
    )
  }
  if (busiest && busiest.count > 0) {
    summary.push(`${busiest.label} has received the most complaints (${busiest.count}).`)
  }
  summary.push(`${data.resolutionRate}% of complaints have been resolved or closed.`)
  if (data.overdue > 0) {
    summary.push(
      `${data.overdue} ${data.overdue === 1 ? 'complaint is' : 'complaints are'} overdue and need attention.`,
    )
  }

  return (
    <>
      {/* ---------------------------------------------------- key numbers */}
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard label="Total complaints" value={data.total} icon={BarChart3} />
        <StatsCard label="Still open" value={data.open} icon={FolderOpen} to="/staff/complaints" />
        <StatsCard
          label="Resolved or closed"
          value={data.resolved}
          hint={`${data.resolutionRate}% of all`}
          icon={CheckCircle2}
          tone="success"
        />
        <StatsCard
          label="Overdue"
          value={data.overdue}
          icon={AlertTriangle}
          tone="danger"
          emphasis={data.overdue > 0}
        />
      </div>

      {/* ------------------------------------------------------ at a glance */}
      <Card>
        <CardContent className="pt-4">
          <SectionLabel className="mb-3">At a glance</SectionLabel>
          <ul className="grid gap-2">
            {summary.map((line) => (
              <li key={line} className="flex gap-2.5 text-[13.5px] leading-relaxed text-ink-700">
                <span
                  aria-hidden="true"
                  className="mt-[9px] size-1.5 shrink-0 rounded-full bg-ink-400"
                />
                {line}
              </li>
            ))}
          </ul>
          {data.avgResolutionHours > 0 ? (
            <p className="mt-3 border-t border-ink-100 pt-3 text-[12.5px] text-ink-500">
              On average a complaint takes{' '}
              <span className="font-medium text-ink-700">
                {formatDuration(data.avgResolutionHours)}
              </span>{' '}
              to resolve.
            </p>
          ) : null}
        </CardContent>
      </Card>

      {/* ------------------------------------------------ how fast we respond */}
      <Card>
        <CardContent className="pt-4">
          <SectionLabel className="mb-4">How quickly complaints are handled</SectionLabel>
          <PerformanceFigures insights={data.insights} />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-4">
          <h2 className="text-[14px] font-semibold text-ink-900">By department</h2>
          <p className="mt-0.5 mb-3 text-[12.5px] text-ink-500">
            Deadlines met, typical response time and the complainants’ ratings.
          </p>
          <DepartmentPerformanceTable insights={data.insights} />
        </CardContent>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <ChartCard
          title="Repeat problems"
          description="The same issue in the same block, reported three or more times in the last 30 days."
        >
          <HotspotList insights={data.insights} />
        </ChartCard>
        <ChartCard
          title="Satisfaction by month"
          description="Average rating (out of 5) from complainants who closed their complaint."
        >
          <SatisfactionTrend insights={data.insights} />
        </ChartCard>
      </div>

      {/* ------------------------------------------------------- the charts */}
      <div className="grid gap-5 lg:grid-cols-2">
        <ChartCard
          title="Most frequent complaints"
          description="The five issues people report most."
        >
          <BarList items={data.topIssues} total={data.total} />
        </ChartCard>

        <ChartCard
          title="Complaints by department"
          description="Which departments receive the most."
        >
          <BarList items={data.byDepartment} total={data.total} />
        </ChartCard>

        <ChartCard title="Last 7 days" description="New complaints each day.">
          <DayColumns days={data.perDay} />
        </ChartCard>

        <ChartCard title="Where complaints stand" description="How many are at each stage.">
          <BarList items={data.byStatus} total={data.total} />
        </ChartCard>

        <ChartCard title="Who is complaining" description="Students compared with teachers.">
          <BarList
            items={[
              { key: 'students', label: 'Students', count: data.bySubmitter.students },
              { key: 'teachers', label: 'Teachers', count: data.bySubmitter.teachers },
            ]}
            total={data.total}
          />
        </ChartCard>

        <ChartCard title="Passed up to you" description="Complaints a department officer transferred.">
          <p className="text-[34px] leading-none font-semibold text-ink-900 tabular-nums">
            {data.transferred}
          </p>
          <p className="mt-2 text-[12.5px] text-ink-500">
            {data.transferred === 0
              ? 'No complaint has been transferred yet.'
              : `${Math.round((data.transferred / data.total) * 100)}% of all complaints.`}
          </p>
        </ChartCard>
      </div>
    </>
  )
}

/* --------------------------------------------------------------- pieces */

function ChartCard({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <Card>
      <CardContent className="pt-4">
        <h2 className="text-[14px] font-semibold text-ink-900">{title}</h2>
        <p className="mt-0.5 mb-4 text-[12.5px] text-ink-500">{description}</p>
        {children}
      </CardContent>
    </Card>
  )
}

/** A label, a bar and a number per row. The number is always written out. */
function BarList({ items, total }: { items: AnalyticsCount[]; total: number }) {
  const max = Math.max(1, ...items.map((item) => item.count))

  if (items.length === 0 || items.every((item) => item.count === 0)) {
    return <p className="text-[12.5px] text-ink-400">Nothing to show yet.</p>
  }

  return (
    <ul className="grid gap-3">
      {items.map((item) => (
        <li key={item.key}>
          <div className="flex items-baseline justify-between gap-3 text-[12.5px]">
            <span className="min-w-0 truncate text-ink-800">{item.label}</span>
            <span className="shrink-0 text-ink-500 tabular-nums">
              <span className="font-medium text-ink-800">{item.count}</span>
              {total > 0 ? ` · ${Math.round((item.count / total) * 100)}%` : ''}
            </span>
          </div>
          <div aria-hidden="true" className="mt-1.5 h-2 overflow-hidden rounded-full bg-ink-100">
            <div
              className="h-full rounded-full bg-ink-800 transition-[width] duration-300"
              style={{ width: `${(item.count / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  )
}

/** Seven small columns, one per day, with the count written above each. */
function DayColumns({ days }: { days: { key: string; label: string; count: number }[] }) {
  const max = Math.max(1, ...days.map((day) => day.count))

  return (
    <ol className="flex h-36 items-end gap-2">
      {days.map((day) => (
        <li key={day.key} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end">
          <span className="text-[12px] font-medium text-ink-800 tabular-nums">{day.count}</span>
          <div
            aria-hidden="true"
            className="mt-1 w-full max-w-9 rounded-t-md bg-ink-800"
            style={{ height: `${Math.max(day.count === 0 ? 2 : 6, (day.count / max) * 100)}%` }}
          />
          <span className="mt-2 text-center text-[10.5px] leading-tight text-ink-500">
            {day.label}
          </span>
        </li>
      ))}
    </ol>
  )
}
