import type { ComponentProps } from 'react'

import { cn } from '@/lib/utils'

export const fieldClasses = [
  'w-full rounded-md border bg-surface text-ink-900',
  'border-ink-300 shadow-xs transition-colors duration-150',
  'placeholder:text-ink-400',
  'hover:border-ink-400',
  'focus-visible:border-brand-600 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-brand-600/25',
  'disabled:cursor-not-allowed disabled:bg-ink-50 disabled:text-ink-400',
  'aria-invalid:border-danger-500 aria-invalid:focus-visible:outline-danger-500/25',
].join(' ')

export function Input({ className, type = 'text', ...props }: ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(fieldClasses, 'h-9.5 px-3 text-sm', className)}
      {...props}
    />
  )
}

export function Textarea({ className, rows = 5, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      rows={rows}
      className={cn(fieldClasses, 'min-h-24 px-3 py-2.5 text-sm leading-relaxed', className)}
      {...props}
    />
  )
}
