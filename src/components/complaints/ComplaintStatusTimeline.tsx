import { Check } from 'lucide-react'

import { LIFECYCLE_STEPS, STATUS_META } from '@/lib/constants'
import { dueLabel, formatDateTime, isOverdue } from '@/lib/dates'
import { cn } from '@/lib/utils'
import type { ComplaintView } from '@/types'

type StepState = 'done' | 'current' | 'upcoming'

/**
 * The vertical lifecycle for a single complaint.
 *
 * This is the component that answers "what is happening to my complaint?" — so
 * the current step always carries the next expected update, and a closed
 * complaint never shows a pending step as if work were still coming.
 */
export function ComplaintStatusTimeline({
  complaint,
  omit = [],
}: {
  complaint: ComplaintView
  /**
   * Lifecycle step keys to leave out. A complaint whose status belongs to an
   * omitted step shows that live status on the next step that is shown.
   */
  omit?: string[]
}) {
  const currentStep = STATUS_META[complaint.status].step
  /* Keep each step's position in the full lifecycle so states stay correct. */
  const steps = LIFECYCLE_STEPS.map((step, index) => ({ ...step, number: index + 1 })).filter(
    (step) => !omit.includes(step.key),
  )
  const currentNumber = steps.find((step) => step.number >= currentStep)?.number

  /** The most recent timeline entry that belongs to a lifecycle stage. */
  const stampFor = (statuses: string[]): string | undefined => {
    const match = [...complaint.timeline]
      .reverse()
      .find((event) =>
        statuses.some(
          (status) =>
            event.type === status || event.label.toLowerCase().includes(status.toLowerCase()),
        ),
      )
    return match?.at
  }

  const stamps: Record<string, string | undefined> = {
    submitted: complaint.submittedAt,
    screening: stampFor(['SCREENED']),
    assigned: stampFor(['ASSIGNED', 'REASSIGNED']),
    investigation: stampFor(['INVESTIGATION_STARTED', 'REOPENED']),
    resolution: complaint.resolvedAt,
    closed: complaint.closedAt,
  }

  return (
    <ol className="relative">
      {steps.map((step, index) => {
        const state: StepState =
          complaint.status === 'CLOSED'
            ? 'done'
            : step.number < (currentNumber ?? currentStep)
              ? 'done'
              : step.number === currentNumber
                ? 'current'
                : 'upcoming'

        const isLast = index === steps.length - 1
        const stamp = stamps[step.key]

        /* The current stage borrows the live status label, so a reopened or
           action-required complaint reads truthfully rather than generically. */
        const label =
          state === 'current' && step.statuses.includes(complaint.status)
            ? STATUS_META[complaint.status].label
            : step.label

        return (
          <li key={step.key} className={cn('relative flex gap-3', !isLast && 'pb-5')}>
            {!isLast ? (
              <span
                aria-hidden="true"
                className={cn(
                  'absolute top-5 left-[9px] h-[calc(100%-1.25rem)] w-px',
                  state === 'done' ? 'bg-success-200' : 'bg-ink-200',
                )}
              />
            ) : null}

            <span
              aria-hidden="true"
              className={cn(
                'relative z-1 mt-0.5 grid size-[19px] shrink-0 place-items-center rounded-full border-2 bg-surface',
                state === 'done' && 'border-success-600 bg-success-600 text-white',
                state === 'current' && 'border-brand-600 bg-brand-600 ring-3 ring-brand-100',
                state === 'upcoming' && 'border-ink-300',
              )}
            >
              {state === 'done' ? <Check className="size-3" strokeWidth={3.2} /> : null}
            </span>

            <div className="min-w-0 pb-0.5">
              <p
                className={cn(
                  'text-[13.5px] leading-snug',
                  state === 'upcoming' ? 'text-ink-400' : 'font-medium text-ink-900',
                )}
              >
                {label}
                {state === 'current' ? (
                  <span className="ml-2 text-[11.5px] font-medium text-brand-700">Current</span>
                ) : null}
              </p>

              {state === 'current' ? (
                <p className="mt-0.5 text-[12px] leading-relaxed text-ink-500">
                  {STATUS_META[complaint.status].studentHint}
                </p>
              ) : null}

              {stamp && state !== 'upcoming' ? (
                <p className="mt-0.5 text-[11.5px] text-ink-400 tabular-nums">
                  {formatDateTime(stamp)}
                </p>
              ) : null}

              {state === 'current' && complaint.dueAt && complaint.status !== 'RESOLVED' ? (
                <p
                  className={cn(
                    'mt-1 text-[11.5px] font-medium',
                    isOverdue(complaint.dueAt) ? 'text-danger-600' : 'text-ink-500',
                  )}
                >
                  Next update{' '}
                  {/* Lower-case only the first letter: "by 27 Nov", not "by 27 nov". */}
                  {dueLabel(complaint.dueAt).replace(/^./, (first) => first.toLowerCase())}
                </p>
              ) : null}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
