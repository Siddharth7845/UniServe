import { ArrowLeft, Printer } from 'lucide-react'
import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import { ErrorState } from '@/components/common/ErrorState'
import {
  DepartmentPerformanceTable,
  HotspotList,
  PerformanceFigures,
} from '@/components/dashboard/Performance'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { LoadingRegion, Skeleton } from '@/components/ui/skeleton'
import { useAsync } from '@/hooks/useAsync'
import { useCurrentUser } from '@/hooks/useAuth'
import { APP_NAME, INSTITUTION, INSTITUTION_CREST } from '@/lib/constants'
import { formatDate, formatDuration } from '@/lib/dates'
import { getAnalytics } from '@/services/complaints'

/** "2026-11" for the month before today: a report usually covers the month just finished. */
function lastMonth(): string {
  const now = new Date()
  const month = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  return `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`
}

/**
 * A one-page monthly summary for the principal or the grievance committee.
 * Printed (or saved as PDF) from the browser, like the complaint report.
 */
export function StaffMonthlyReportPage() {
  const user = useCurrentUser()
  const [searchParams, setSearchParams] = useSearchParams()
  const month = /^\d{4}-\d{2}$/.test(searchParams.get('month') ?? '')
    ? (searchParams.get('month') as string)
    : lastMonth()

  const result = useAsync(() => getAnalytics(user, { month }), [user.id, month])
  const data = result.data

  useEffect(() => {
    document.title = `Monthly report ${data?.period?.label ?? month} · ${APP_NAME}`
  }, [data, month])

  return (
    <div className="min-h-dvh bg-canvas print:bg-white">
      <div className="sticky top-0 z-30 border-b border-ink-200 bg-surface/95 backdrop-blur-sm print:hidden">
        <div className="mx-auto flex max-w-[210mm] flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Button asChild variant="ghost" size="sm">
            <Link to="/staff/analytics">
              <ArrowLeft aria-hidden="true" />
              Back to analytics
            </Link>
          </Button>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-[12.5px] text-ink-600">
              Month
              <Input
                type="month"
                value={month}
                max={new Date().toISOString().slice(0, 7)}
                onChange={(event) => {
                  if (event.target.value) setSearchParams({ month: event.target.value })
                }}
                className="h-8 w-[10rem] text-[13px]"
              />
            </label>
            <Button variant="primary" size="sm" onClick={() => window.print()}>
              <Printer aria-hidden="true" />
              Print / Save as PDF
            </Button>
          </div>
        </div>
      </div>

      {result.state === 'error' ? (
        <div className="p-6">
          <ErrorState error={result.error} onRetry={result.reload} context="the monthly report" />
        </div>
      ) : result.isFirstLoad || !data ? (
        <LoadingRegion label="Loading the monthly report" className="mx-auto max-w-3xl p-6">
          <Skeleton className="h-8 w-1/2" />
          <Skeleton className="mt-4 h-64 w-full" />
        </LoadingRegion>
      ) : (
        <article className="mx-auto my-6 max-w-[210mm] border border-ink-200 bg-white p-8 text-ink-900 shadow-md sm:p-10 print:my-0 print:max-w-none print:border-0 print:p-0 print:shadow-none">
          <header className="flex items-start justify-between gap-4 border-b-2 border-ink-900 pb-4">
            <div className="flex items-center gap-3">
              <img
                src={INSTITUTION_CREST}
                alt=""
                width={52}
                height={52}
                className="size-14 shrink-0 object-contain"
              />
              <div>
                <p className="text-[15px] leading-tight font-bold">{INSTITUTION}</p>
                <p className="mt-0.5 text-[12.5px] text-ink-600">Grievance Cell · Monthly Report</p>
              </div>
            </div>
            <div className="text-right text-[12px] leading-relaxed text-ink-600">
              <p className="text-[14px] font-semibold text-ink-900">
                {data.period?.label ?? month}
              </p>
              <p>Prepared {formatDate(new Date().toISOString())}</p>
            </div>
          </header>

          <Section title="Summary">
            {data.total === 0 ? (
              <p className="text-[13px] leading-relaxed text-ink-700">
                No complaints were submitted in {data.period?.label ?? month}.
              </p>
            ) : (
              <p className="text-[13px] leading-relaxed text-ink-700">
                {data.total} complaint{data.total === 1 ? ' was' : 's were'} submitted this month.{' '}
                {data.resolved} {data.resolved === 1 ? 'has' : 'have'} been resolved or closed (
                {data.resolutionRate}%), and {data.open} {data.open === 1 ? 'is' : 'are'} still open
                {data.overdue > 0
                  ? `, of which ${data.overdue} ${data.overdue === 1 ? 'is' : 'are'} overdue`
                  : ''}
                .
                {data.avgResolutionHours > 0
                  ? ` On average a complaint took ${formatDuration(data.avgResolutionHours)} to resolve.`
                  : ''}{' '}
                {data.bySubmitter.students} came from students and {data.bySubmitter.teachers} from
                teachers.
              </p>
            )}
          </Section>

          <Section title="Response performance">
            <PerformanceFigures insights={data.insights} />
          </Section>

          <Section title="By department">
            <DepartmentPerformanceTable insights={data.insights} />
          </Section>

          <Section title="Most frequent complaints">
            {data.topIssues.length === 0 ? (
              <p className="text-[12.5px] text-ink-500">No complaints this month.</p>
            ) : (
              <ol className="grid list-decimal gap-1 pl-5 text-[13px] text-ink-700">
                {data.topIssues.map((issue) => (
                  <li key={issue.key}>
                    {issue.label} — {issue.count}
                  </li>
                ))}
              </ol>
            )}
          </Section>

          <Section title="Repeat problems">
            <p className="mb-2 text-[12px] text-ink-500">
              The same issue in the same block, reported three or more times this month.
            </p>
            <HotspotList insights={data.insights} linked={false} />
          </Section>

          <footer className="mt-10 grid grid-cols-2 gap-10 text-[12px] text-ink-600">
            <div className="border-t border-ink-400 pt-1.5">Grievance Officer</div>
            <div className="border-t border-ink-400 pt-1.5">Principal / Committee chair</div>
          </footer>
          <p className="mt-6 text-[11px] text-ink-400">
            Figures count complaints submitted in {data.period?.label ?? month}. No complainant is
            identified in this report. “On time” is judged against the response windows shown in
            Settings; complaints filed before those were recorded are not counted in those rates.
          </p>
        </article>
      )}
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6 break-inside-avoid">
      <h2 className="mb-2.5 text-[13px] font-bold tracking-wide text-ink-900 uppercase">{title}</h2>
      {children}
    </section>
  )
}
