import * as LabelPrimitive from '@radix-ui/react-label'
import type { ComponentProps, ReactNode } from 'react'

import { cn } from '@/lib/utils'

export function Label({
  className,
  ...props
}: ComponentProps<typeof LabelPrimitive.Root>) {
  return (
    <LabelPrimitive.Root
      data-slot="label"
      className={cn(
        'flex items-center gap-1.5 text-[13px] font-medium text-ink-700 select-none',
        'peer-disabled:cursor-not-allowed peer-disabled:opacity-60',
        className,
      )}
      {...props}
    />
  )
}

interface FieldProps {
  label: string
  htmlFor: string
  /** Guidance shown under the label, before the control. */
  hint?: ReactNode
  /** Validation message. Wired to the control via aria-describedby. */
  error?: string
  optional?: boolean
  children: ReactNode
  className?: string
}

/**
 * Label + hint + control + error, wired together so screen readers announce
 * the guidance and the failure alongside the input.
 */
export function Field({
  label,
  htmlFor,
  hint,
  error,
  optional = false,
  children,
  className,
}: FieldProps) {
  const hintId = hint ? `${htmlFor}-hint` : undefined
  const errorId = error ? `${htmlFor}-error` : undefined

  return (
    <div className={cn('grid gap-1.5', className)}>
      <div className="flex items-baseline justify-between gap-3">
        <Label htmlFor={htmlFor}>{label}</Label>
        {optional ? <span className="text-[11.5px] text-ink-400">Optional</span> : null}
      </div>
      {hint ? (
        <p id={hintId} className="text-[12.5px] leading-relaxed text-ink-500">
          {hint}
        </p>
      ) : null}
      <div aria-describedby={cn(hintId, errorId) || undefined}>{children}</div>
      {error ? (
        <p id={errorId} role="alert" className="text-[12.5px] font-medium text-danger-600">
          {error}
        </p>
      ) : null}
    </div>
  )
}
