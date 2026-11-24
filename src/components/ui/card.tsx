import type { ComponentProps } from 'react'

import { cn } from '@/lib/utils'

export function Card({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="card"
      className={cn(
        /* min-w-0 so a Card holding a wide table cannot stretch its grid or
           flex track — the table's own overflow-x-auto does the scrolling. */
        'min-w-0 rounded-lg border border-ink-200 bg-surface shadow-sm',
        className,
      )}
      {...props}
    />
  )
}

export function CardHeader({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-header"
      className={cn('flex flex-wrap items-start justify-between gap-3 px-5 pt-4 pb-3', className)}
      {...props}
    />
  )
}

export function CardTitle({ className, ...props }: ComponentProps<'h3'>) {
  return (
    <h3
      data-slot="card-title"
      className={cn('text-[15px] leading-tight font-semibold text-ink-900', className)}
      {...props}
    />
  )
}

export function CardDescription({ className, ...props }: ComponentProps<'p'>) {
  return (
    <p
      data-slot="card-description"
      className={cn('mt-0.5 text-[13px] leading-relaxed text-ink-500', className)}
      {...props}
    />
  )
}

export function CardContent({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="card-content" className={cn('px-5 pb-5', className)} {...props} />
}

export function CardFooter({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-footer"
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 border-t border-ink-100 px-5 py-3',
        className,
      )}
      {...props}
    />
  )
}

/** Small uppercase heading used above grouped content inside a card. */
export function SectionLabel({ className, ...props }: ComponentProps<'h4'>) {
  return (
    <h4
      className={cn(
        'text-[11px] font-semibold tracking-[0.07em] text-ink-400 uppercase',
        className,
      )}
      {...props}
    />
  )
}
