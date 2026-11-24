import { Check } from 'lucide-react'

import { cn } from '@/lib/utils'

export interface Step {
  key: string
  label: string
}

/**
 * Horizontal progress for the submission flow. Completed steps are clickable so
 * a student can go back and change an answer without losing the rest.
 */
export function StepIndicator({
  steps,
  current,
  onStepSelect,
}: {
  steps: Step[]
  /** Zero-based index of the active step. */
  current: number
  onStepSelect?: (index: number) => void
}) {
  return (
    <nav aria-label="Submission progress">
      <ol className="flex flex-wrap items-center gap-y-2">
        {steps.map((step, index) => {
          const done = index < current
          const active = index === current
          const clickable = done && onStepSelect !== undefined

          const content = (
            <span
              className={cn(
                'flex items-center gap-2 rounded-md px-1 py-0.5 text-[12.5px] whitespace-nowrap transition-colors',
                done && 'text-success-700',
                active && 'font-medium text-brand-700',
                !done && !active && 'text-ink-400',
                clickable && 'hover:bg-ink-100',
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'grid size-5 shrink-0 place-items-center rounded-full border text-[11px] font-semibold',
                  done && 'border-success-600 bg-success-600 text-white',
                  active && 'border-brand-600 bg-brand-50 text-brand-700',
                  !done && !active && 'border-ink-300 text-ink-400',
                )}
              >
                {done ? <Check className="size-3" strokeWidth={3.2} /> : index + 1}
              </span>
              {step.label}
            </span>
          )

          return (
            <li key={step.key} className="flex items-center">
              {clickable ? (
                <button
                  type="button"
                  onClick={() => {
                    onStepSelect(index)
                  }}
                  className="rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                >
                  {content}
                  <span className="sr-only"> — completed, go back to this step</span>
                </button>
              ) : (
                <span aria-current={active ? 'step' : undefined}>{content}</span>
              )}

              {index < steps.length - 1 ? (
                <span
                  aria-hidden="true"
                  className={cn(
                    'mx-2 h-px w-5 shrink-0 sm:w-7',
                    done ? 'bg-success-200' : 'bg-ink-200',
                  )}
                />
              ) : null}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
