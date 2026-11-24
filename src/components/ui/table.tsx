import type { ComponentProps } from 'react'

import { cn } from '@/lib/utils'

/**
 * Accessible data table. The wrapper scrolls horizontally rather than letting
 * the page body scroll sideways, and every table takes a `caption` so screen
 * readers announce what the rows are.
 */
export function Table({
  className,
  caption,
  children,
  ...props
}: ComponentProps<'table'> & { caption: string }) {
  return (
    /* `relative` matters: the sr-only spans inside badges are absolutely
       positioned, and a static wrapper would not clip them — they would escape
       to the initial containing block and widen the whole document. */
    <div className="relative w-full overflow-x-auto">
      <table
        className={cn('w-full caption-bottom border-collapse text-[13px]', className)}
        {...props}
      >
        <caption className="sr-only">{caption}</caption>
        {children}
      </table>
    </div>
  )
}

export function TableHeader({ className, ...props }: ComponentProps<'thead'>) {
  return <thead className={cn('[&_tr]:border-b [&_tr]:border-ink-200', className)} {...props} />
}

export function TableBody({ className, ...props }: ComponentProps<'tbody'>) {
  return <tbody className={cn('[&_tr:last-child]:border-0', className)} {...props} />
}

export function TableRow({
  className,
  interactive = false,
  ...props
}: ComponentProps<'tr'> & { interactive?: boolean }) {
  return (
    <tr
      className={cn(
        'border-b border-ink-100 transition-colors duration-150',
        interactive && 'cursor-pointer hover:bg-ink-50/70',
        'data-[state=selected]:bg-brand-50',
        className,
      )}
      {...props}
    />
  )
}

export function TableHead({ className, ...props }: ComponentProps<'th'>) {
  return (
    <th
      scope="col"
      className={cn(
        'px-3 py-2.5 text-left align-middle text-[11px] font-semibold tracking-[0.05em] whitespace-nowrap text-ink-500 uppercase',
        className,
      )}
      {...props}
    />
  )
}

export function TableCell({ className, ...props }: ComponentProps<'td'>) {
  return <td className={cn('px-3 py-3 align-middle text-ink-700', className)} {...props} />
}
