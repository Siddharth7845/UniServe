import { ArrowRight, Clock, MessageSquareReply } from 'lucide-react'
import { Link } from 'react-router-dom'

import {
  CategoryChip,
  PriorityBadge,
  PrivacyBadge,
  StatusBadge,
} from '@/components/complaints/badges'
import { Card } from '@/components/ui/card'
import { departmentName } from '@/data/departments'
import { userName } from '@/data/users'
import { dueLabel, relativeTime } from '@/lib/dates'
import { cn } from '@/lib/utils'
import type { ComplaintView } from '@/types'

/**
 * Student-facing complaint card. Used on the dashboard and as the mobile
 * representation of a table row.
 *
 * The card raises its voice in exactly one case: when the student is the one
 * holding the complaint up.
 */
export function ComplaintCard({ complaint }: { complaint: ComplaintView }) {
  const needsStudent = complaint.status === 'ACTION_REQUIRED'
  const handler = complaint.assignedToId ? userName(complaint.assignedToId) : undefined

  return (
    <Card
      className={cn(
        'transition-shadow duration-150 hover:shadow-md',
        needsStudent && 'border-warning-200',
      )}
    >
      <Link
        to={`/student/complaints/${complaint.reference}`}
        className="block rounded-lg p-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
      >
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[12px] text-ink-500 tabular-nums">
                {complaint.reference}
              </span>
              <PrivacyBadge privacy={complaint.privacy} size="sm" />
            </div>
            <h3 className="mt-1 text-[15px] leading-snug font-semibold text-ink-900">
              {complaint.title}
            </h3>
          </div>
          <StatusBadge status={complaint.status} />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <CategoryChip category={complaint.category} />
          <PriorityBadge priority={complaint.priority} size="sm" />
          {complaint.assignedDepartmentId ? (
            <span className="text-[12.5px] text-ink-500">
              {departmentName(complaint.assignedDepartmentId)}
              {handler ? ` · ${handler}` : ''}
            </span>
          ) : (
            <span className="text-[12.5px] text-ink-400 italic">Awaiting screening</span>
          )}
          <span className="text-[12.5px] text-ink-400">
            Submitted {relativeTime(complaint.submittedAt)}
          </span>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-ink-100 pt-3">
          {needsStudent ? (
            <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-warning-700">
              <MessageSquareReply className="size-3.5" aria-hidden="true" />
              Waiting on your reply
            </span>
          ) : complaint.status === 'RESOLVED' ? (
            <span className="text-[12.5px] text-ink-500">
              Resolved {relativeTime(complaint.resolvedAt)} — confirm or ask for a review
            </span>
          ) : complaint.status === 'CLOSED' ? (
            <span className="text-[12.5px] text-ink-400">
              Closed {relativeTime(complaint.closedAt)}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-[12.5px] text-ink-500">
              <Clock className="size-3.5 text-ink-400" aria-hidden="true" />
              Next update {dueLabel(complaint.dueAt).toLowerCase()}
            </span>
          )}

          <span className="inline-flex items-center gap-1 text-[12.5px] font-medium text-brand-700">
            {needsStudent ? 'Reply now' : 'View details'}
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </span>
        </div>
      </Link>
    </Card>
  )
}
