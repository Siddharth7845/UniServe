import { ChevronLeft, ChevronRight } from 'lucide-react'

import { Button } from '@/components/ui/button'

/**
 * Range summary plus previous/next. A page-number strip adds little for the
 * volumes here and a lot of noise, so it is deliberately left out.
 */
export function Pagination({
  page,
  pageSize,
  total,
  totalPages,
  onPageChange,
  itemLabel = 'complaints',
}: {
  page: number
  pageSize: number
  total: number
  totalPages: number
  onPageChange: (page: number) => void
  itemLabel?: string
}) {
  if (total === 0) return null

  const first = (page - 1) * pageSize + 1
  const last = Math.min(page * pageSize, total)

  return (
    <nav
      aria-label={`${itemLabel} pagination`}
      className="flex flex-wrap items-center justify-between gap-3 border-t border-ink-100 px-4 py-3"
    >
      <p className="text-[12.5px] text-ink-500">
        Showing{' '}
        <span className="font-medium text-ink-700 tabular-nums">
          {first}–{last}
        </span>{' '}
        of <span className="font-medium text-ink-700 tabular-nums">{total}</span> {itemLabel}
      </p>

      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant="secondary"
          disabled={page <= 1}
          onClick={() => {
            onPageChange(page - 1)
          }}
        >
          <ChevronLeft aria-hidden="true" />
          Previous
        </Button>
        <span aria-current="page" className="px-1 text-[12.5px] text-ink-500 tabular-nums">
          Page {page} of {totalPages}
        </span>
        <Button
          size="sm"
          variant="secondary"
          disabled={page >= totalPages}
          onClick={() => {
            onPageChange(page + 1)
          }}
        >
          Next
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>
    </nav>
  )
}
