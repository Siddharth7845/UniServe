import { Link } from 'react-router-dom'

import { STATUS_META } from '@/lib/constants'
import { relativeTime } from '@/lib/dates'
import { cn } from '@/lib/utils'
import type { ComplaintView, TimelineEvent, TimelineEventType } from '@/types'

interface FeedEntry {
  event: TimelineEvent
  complaint: ComplaintView
}

/** Timeline event types worth surfacing on a dashboard. */
const NOTEWORTHY: TimelineEventType[] = [
  'SUBMITTED',
  'SCREENED',
  'ASSIGNED',
  'REASSIGNED',
  'INFO_REQUESTED',
  'INFO_PROVIDED',
  'INVESTIGATION_STARTED',
  'OUTCOME_RECORDED',
  'RESOLVED',
  'REOPENED',
  'TRANSFERRED',
  'CLOSED',
  'STATUS_CHANGED',
]

const DOT_TONE: Partial<Record<TimelineEventType, string>> = {
  SUBMITTED: 'bg-info-500',
  SCREENED: 'bg-info-500',
  ASSIGNED: 'bg-brand-600',
  REASSIGNED: 'bg-brand-600',
  INVESTIGATION_STARTED: 'bg-brand-600',
  INFO_REQUESTED: 'bg-warning-500',
  INFO_PROVIDED: 'bg-brand-600',
  REOPENED: 'bg-warning-500',
  TRANSFERRED: 'bg-warning-500',
  OUTCOME_RECORDED: 'bg-success-600',
  RESOLVED: 'bg-success-600',
  CLOSED: 'bg-ink-400',
}

/**
 * Cross-complaint activity, newest first. Every entry links back to the
 * complaint it belongs to, so the feed is a way in rather than a dead end.
 */
export function ActivityFeed({
  complaints,
  limit = 6,
  basePath = '/student/complaints',
}: {
  complaints: ComplaintView[]
  limit?: number
  basePath?: string
}) {
  const entries: FeedEntry[] = complaints
    .flatMap((complaint) =>
      complaint.timeline
        .filter((event) => NOTEWORTHY.includes(event.type) && !event.internal)
        .map((event) => ({ event, complaint })),
    )
    .sort((a, b) => b.event.at.localeCompare(a.event.at))
    .slice(0, limit)

  if (entries.length === 0) {
    return (
      <p className="px-1 py-6 text-center text-[13px] text-ink-400">
        Nothing has happened yet. Updates will appear here as your complaints move forward.
      </p>
    )
  }

  return (
    <ol className="relative">
      {entries.map(({ event, complaint }, index) => {
        const isLast = index === entries.length - 1

        return (
          <li key={`${complaint.id}-${event.id}`} className={cn('relative flex gap-3', !isLast && 'pb-4')}>
            {!isLast ? (
              <span
                aria-hidden="true"
                className="absolute top-4 left-[4.5px] h-[calc(100%-1rem)] w-px bg-ink-200"
              />
            ) : null}
            <span
              aria-hidden="true"
              className={cn(
                'relative z-1 mt-1.5 size-2.5 shrink-0 rounded-full ring-2 ring-surface',
                DOT_TONE[event.type] ?? 'bg-ink-400',
              )}
            />
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] leading-snug text-ink-800">{event.label}</p>
              {event.detail ? (
                <p className="mt-0.5 line-clamp-2 text-[12px] leading-relaxed text-ink-500">
                  {event.detail}
                </p>
              ) : null}
              <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[11.5px] text-ink-400">
                <Link
                  to={`${basePath}/${complaint.reference}`}
                  className="font-mono tabular-nums transition-colors hover:text-brand-700 hover:underline"
                >
                  {complaint.reference}
                </Link>
                <span aria-hidden="true">·</span>
                <span>{relativeTime(event.at)}</span>
                <span aria-hidden="true">·</span>
                <span>{STATUS_META[complaint.status].label}</span>
              </p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
