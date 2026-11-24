import * as SeparatorPrimitive from '@radix-ui/react-separator'
import type { ComponentProps } from 'react'

import { cn } from '@/lib/utils'

/**
 * Initials avatar. Deliberately not an image component: the prototype has no
 * photographs, and initials read better in dense staff tables anyway.
 *
 * `tone="muted"` is used for staff, `tone="brand"` for the signed-in student,
 * so a conversation thread reads at a glance without colour being the only cue
 * (names are always printed next to the avatar).
 */
export function Avatar({
  initials,
  name,
  size = 'md',
  tone = 'brand',
  className,
}: {
  initials: string
  /** Used for the accessible label; the visible text is the initials. */
  name?: string
  size?: 'xs' | 'sm' | 'md' | 'lg'
  tone?: 'brand' | 'muted'
  className?: string
}) {
  const sizes = {
    xs: 'size-6 text-[10px]',
    sm: 'size-7 text-[11px]',
    md: 'size-8.5 text-[12px]',
    lg: 'size-11 text-sm',
  }

  return (
    <span
      className={cn(
        'grid shrink-0 place-items-center rounded-full font-semibold select-none',
        tone === 'brand' ? 'bg-brand-100 text-brand-700' : 'bg-ink-100 text-ink-600',
        sizes[size],
        className,
      )}
      aria-hidden={name ? undefined : 'true'}
      aria-label={name}
      role={name ? 'img' : undefined}
    >
      {initials}
    </span>
  )
}

export function Separator({
  className,
  orientation = 'horizontal',
  ...props
}: ComponentProps<typeof SeparatorPrimitive.Root>) {
  return (
    <SeparatorPrimitive.Root
      orientation={orientation}
      className={cn(
        'shrink-0 bg-ink-200',
        orientation === 'horizontal' ? 'h-px w-full' : 'h-full w-px',
        className,
      )}
      {...props}
    />
  )
}
