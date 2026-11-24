import { Link } from 'react-router-dom'

import { formatDuration } from '@/lib/dates'
import type { ComplaintInsights } from '@/types'

/**
 * Response-time and repeat-problem figures, shared by the Analytics page and
 * the monthly report. Every number is written out; nothing relies on a chart.
 */

export const rate = (value: number | null) => (value === null ? '—' : `${value}%`)
export const hours = (value: number | null) => (value === null ? '—' : formatDuration(value))
export const stars = (value: number | null) => (value === null ? '—' : `${value.toFixed(1)} / 5`)

export function PerformanceFigures({ insights }: { insights: ComplaintInsights }) {
  const figures = [
    {
      label: 'Typical first response',
      value: hours(insights.firstResponse.medianHours),
      hint: 'Median time to the first reply the complainant could see.',
    },
    {
      label: 'First response on time',
      value: rate(insights.firstResponse.onTimeRate),
      hint: `Of ${insights.firstResponse.measured} complaint${insights.firstResponse.measured === 1 ? '' : 's'} that could be measured.`,
    },
    {
      label: 'Resolved on time',
      value: rate(insights.resolution.onTimeRate),
      hint: `Of ${insights.resolution.measured} resolved complaint${insights.resolution.measured === 1 ? '' : 's'}.`,
    },
    {
      label: 'Satisfaction',
      value: stars(insights.satisfaction.average),
      hint: `From ${insights.satisfaction.count} rating${insights.satisfaction.count === 1 ? '' : 's'}.`,
    },
    {
      label: 'Escalated for a missed deadline',
      value: String(insights.autoEscalated),
      hint: 'Moved to the Grievance Officer automatically.',
    },
    {
      label: 'Reopened by the complainant',
      value: String(insights.reopened),
      hint: 'The outcome did not hold for them.',
    },
  ]

  return (
    <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
      {figures.map((figure) => (
        <div key={figure.label} className="min-w-0">
          <dt className="text-[12px] font-medium text-ink-500">{figure.label}</dt>
          <dd className="mt-0.5 text-[22px] leading-tight font-semibold text-ink-900 tabular-nums">
            {figure.value}
          </dd>
          <dd className="mt-0.5 text-[11.5px] leading-snug text-ink-400">{figure.hint}</dd>
        </div>
      ))}
    </dl>
  )
}

export function DepartmentPerformanceTable({ insights }: { insights: ComplaintInsights }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[40rem] text-left text-[12.5px]">
        <caption className="sr-only">How each department is doing</caption>
        <thead>
          <tr className="border-b border-ink-200 text-[11.5px] text-ink-500">
            <th scope="col" className="py-2 pr-3 font-medium">Department</th>
            <th scope="col" className="py-2 pr-3 text-right font-medium">Complaints</th>
            <th scope="col" className="py-2 pr-3 text-right font-medium">Open</th>
            <th scope="col" className="py-2 pr-3 text-right font-medium">Overdue</th>
            <th scope="col" className="py-2 pr-3 text-right font-medium">First reply on time</th>
            <th scope="col" className="py-2 pr-3 text-right font-medium">Resolved on time</th>
            <th scope="col" className="py-2 pr-3 text-right font-medium">Typical first reply</th>
            <th scope="col" className="py-2 text-right font-medium">Rating</th>
          </tr>
        </thead>
        <tbody>
          {insights.departments.map((row) => (
            <tr key={row.key} className="border-b border-ink-100 last:border-0">
              <th scope="row" className="py-2 pr-3 font-medium text-ink-800">{row.label}</th>
              <td className="py-2 pr-3 text-right tabular-nums">{row.total}</td>
              <td className="py-2 pr-3 text-right tabular-nums">{row.open}</td>
              <td className={`py-2 pr-3 text-right tabular-nums ${row.overdue > 0 ? 'font-semibold text-danger-700' : ''}`}>
                {row.overdue}
              </td>
              <td className="py-2 pr-3 text-right tabular-nums">{rate(row.firstResponseOnTimeRate)}</td>
              <td className="py-2 pr-3 text-right tabular-nums">{rate(row.resolvedOnTimeRate)}</td>
              <td className="py-2 pr-3 text-right tabular-nums">{hours(row.medianFirstResponseHours)}</td>
              <td className="py-2 text-right tabular-nums">
                {row.averageRating === null ? '—' : `${row.averageRating.toFixed(1)} (${row.ratings})`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function HotspotList({ insights, linked = true }: { insights: ComplaintInsights; linked?: boolean }) {
  if (insights.hotspots.length === 0) {
    return (
      <p className="text-[12.5px] text-ink-500">
        No problem has been reported three or more times in the same block.
      </p>
    )
  }
  return (
    <ul className="grid gap-3">
      {insights.hotspots.map((spot) => (
        <li key={spot.key} className="rounded-md border border-ink-200 px-3 py-2.5">
          <p className="text-[13px] font-medium text-ink-900">
            {spot.issue} · {spot.blockLabel}
          </p>
          <p className="mt-0.5 text-[12px] text-ink-600">
            {spot.reports} reports ({spot.complaints} complaint{spot.complaints === 1 ? '' : 's'}
            {spot.reports > spot.complaints ? ` plus ${spot.reports - spot.complaints} “me too”` : ''}),{' '}
            {spot.open} still open.
          </p>
          <p className="mt-1 flex flex-wrap gap-x-2 gap-y-1 font-mono text-[11.5px] text-ink-500">
            {spot.references.map((reference) =>
              linked ? (
                <Link key={reference} to={`/staff/complaints/${reference}`} className="text-brand-700 hover:underline">
                  {reference}
                </Link>
              ) : (
                <span key={reference}>{reference}</span>
              ),
            )}
          </p>
        </li>
      ))}
    </ul>
  )
}

export function SatisfactionTrend({ insights }: { insights: ComplaintInsights }) {
  const months = insights.satisfaction.byMonth
  if (months.every((month) => month.count === 0)) {
    return <p className="text-[12.5px] text-ink-500">No ratings in the last six months yet.</p>
  }
  return (
    <ol className="flex h-36 items-end gap-2">
      {months.map((month) => (
        <li key={month.key} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end">
          <span className="text-[12px] font-medium text-ink-800 tabular-nums">
            {month.average === null ? '—' : month.average.toFixed(1)}
          </span>
          <div
            aria-hidden="true"
            className="mt-1 w-full max-w-9 rounded-t-md bg-ink-800"
            style={{ height: `${month.average === null ? 2 : Math.max(6, (month.average / 5) * 100)}%` }}
          />
          <span className="mt-2 text-center text-[10.5px] leading-tight text-ink-500">
            {month.label}
            <span className="block text-ink-400">{month.count} rated</span>
          </span>
        </li>
      ))}
    </ol>
  )
}
