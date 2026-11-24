import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Skeleton } from '@/components/ui/skeleton'
import { TONE_TEXT } from '@/lib/constants'
import type { Tone } from '@/lib/constants'
import { cn } from '@/lib/utils'

/**
 * Compact statistic. Deliberately small: these are orientation, not the point
 * of the page, so they never grow into hero cards.
 */
export function StatsCard({
  label,
  value,
  hint,
  tone = 'neutral',
  icon: Icon,
  to,
  emphasis = false,
}: {
  label: string
  value: string | number
  hint?: string
  tone?: Tone
  icon?: LucideIcon
  /** Makes the whole tile a link into the filtered list. */
  to?: string
  /** Draws a coloured border — reserved for counts that need action. */
  emphasis?: boolean
}) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className={cn('text-[12px] font-medium', emphasis ? TONE_TEXT[tone] : 'text-ink-500')}>
          {label}
        </p>
        {Icon ? (
          <Icon
            className={cn('size-3.5', emphasis ? TONE_TEXT[tone] : 'text-ink-300')}
            aria-hidden="true"
          />
        ) : null}
      </div>
      <p
        className={cn(
          'mt-0.5 text-2xl leading-none font-semibold tracking-tight tabular-nums',
          emphasis ? TONE_TEXT[tone] : 'text-ink-900',
        )}
      >
        {value}
      </p>
      {hint ? <p className="mt-1.5 text-[11.5px] text-ink-400">{hint}</p> : null}
    </>
  )

  const shell = cn(
    'block rounded-lg border bg-surface px-4 py-3.5 shadow-sm transition-colors duration-150',
    emphasis
      ? tone === 'danger'
        ? 'border-danger-200'
        : tone === 'warning'
          ? 'border-warning-200'
          : 'border-brand-200'
      : 'border-ink-200',
    to && 'hover:bg-ink-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600',
  )

  if (to) {
    return (
      <Link to={to} className={shell}>
        {body}
      </Link>
    )
  }

  return <div className={shell}>{body}</div>
}

export function StatsCardSkeleton() {
  return (
    <div className="rounded-lg border border-ink-200 bg-surface px-4 py-3.5 shadow-sm">
      <Skeleton className="h-3 w-20" />
      <Skeleton className="mt-2.5 h-6 w-10" />
    </div>
  )
}
