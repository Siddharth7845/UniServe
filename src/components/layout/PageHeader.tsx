import type { ReactNode } from 'react'

import { Breadcrumb } from '@/components/ui/breadcrumb'
import type { Crumb } from '@/components/ui/breadcrumb'
import { cn } from '@/lib/utils'

export function PageHeader({
  title,
  description,
  crumbs,
  actions,
  className,
}: {
  title: string
  description?: string
  crumbs?: Crumb[]
  actions?: ReactNode
  className?: string
}) {
  return (
    <header className={cn('grid gap-3', className)}>
      {crumbs ? <Breadcrumb items={crumbs} /> : null}
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-[21px] leading-tight font-semibold tracking-tight text-balance text-ink-900 sm:text-[22px]">
            {title}
          </h1>
          {description ? (
            <p className="mt-1 max-w-[68ch] text-[13.5px] leading-relaxed text-ink-500">
              {description}
            </p>
          ) : null}
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </header>
  )
}
