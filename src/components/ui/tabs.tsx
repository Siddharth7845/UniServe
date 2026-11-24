import * as TabsPrimitive from '@radix-ui/react-tabs'
import type { ComponentProps } from 'react'

import { cn } from '@/lib/utils'

export const Tabs = TabsPrimitive.Root

export function TabsList({ className, ...props }: ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      className={cn(
        'flex items-center gap-1 overflow-x-auto border-b border-ink-200',
        /* `overflow-x: auto` forces overflow-y to auto, and the triggers'
           -mb-px overlap makes the strip 1px taller than its box — which
           painted a stray vertical scrollbar. Scrolling still works. */
        '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
        className,
      )}
      {...props}
    />
  )
}

export function TabsTrigger({
  className,
  ...props
}: ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        'relative -mb-px inline-flex items-center gap-2 whitespace-nowrap px-3 pb-2.5 pt-1',
        'text-[13.5px] font-medium text-ink-500 transition-colors duration-150',
        'border-b-2 border-transparent',
        'hover:text-ink-800',
        'data-[state=active]:border-brand-600 data-[state=active]:text-brand-700',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600',
        "[&_svg:not([class*='size-'])]:size-4",
        className,
      )}
      {...props}
    />
  )
}

export function TabsContent({
  className,
  ...props
}: ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      className={cn('pt-5 focus-visible:outline-none', className)}
      {...props}
    />
  )
}
