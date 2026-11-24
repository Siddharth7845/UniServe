import type { ComponentProps } from 'react'

import { TONE_BADGE, TONE_DOT } from '@/lib/constants'
import type { Tone } from '@/lib/constants'
import { cn } from '@/lib/utils'

interface BadgeProps extends ComponentProps<'span'> {
  tone?: Tone
  size?: 'sm' | 'md'
  /** Plain text with no border or dot, for badges used inside dense tables. */
  flat?: boolean
}

export function Badge({
  className,
  tone = 'neutral',
  size = 'md',
  flat = false,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      data-slot="badge"
      className={cn(
        'inline-flex w-fit shrink-0 items-center gap-1.5 rounded-xs border font-medium whitespace-nowrap',
        "[&_svg:not([class*='size-'])]:size-3 [&_svg]:pointer-events-none",
        size === 'sm' ? 'px-1.5 py-px text-[11.5px]' : 'px-2 py-0.5 text-[12px]',
        flat ? 'border-transparent bg-transparent px-0 text-ink-600' : TONE_BADGE[tone],
        className,
      )}
      {...props}
    >
      {flat ? null : (
        <span
          aria-hidden="true"
          className={cn('size-1.5 shrink-0 rounded-full', TONE_DOT[tone])}
        />
      )}
      {children}
    </span>
  )
}
