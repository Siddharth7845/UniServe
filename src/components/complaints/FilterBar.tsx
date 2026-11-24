import { Search, X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { CATEGORY_META, CATEGORY_ORDER, PRIORITY_META, STATUS_META } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { COMPLAINT_STATUSES, PRIORITIES } from '@/types'
import type { CategoryId, ComplaintStatus, Priority } from '@/types'

export interface FilterValues {
  query: string
  status: ComplaintStatus | 'ALL'
  category: CategoryId | 'ALL'
  priority: Priority | 'ALL'
  from: string
}

export const emptyFilters: FilterValues = {
  query: '',
  status: 'ALL',
  category: 'ALL',
  priority: 'ALL',
  from: '',
}

const DATE_RANGES = [
  /* Not '': the select treats an empty value as "nothing chosen" and shows a blank box. */
  { value: 'ANY', label: 'Any time' },
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 3 months' },
]

/**
 * Search plus four filters. Status leads because it is the question students
 * and officers actually ask first; everything else collapses onto one row and
 * wraps on narrow screens rather than hiding behind a "more filters" menu.
 */
export function FilterBar({
  value,
  onChange,
  /** Status pills shown above the row, for the common student journeys. */
  quickStatuses,
  resultCount,
}: {
  value: FilterValues
  onChange: (next: FilterValues) => void
  quickStatuses?: (ComplaintStatus | 'ALL')[]
  resultCount?: number
}) {
  const set = <K extends keyof FilterValues>(key: K, next: FilterValues[K]) => {
    onChange({ ...value, [key]: next })
  }

  const isFiltered =
    value.query !== '' ||
    value.status !== 'ALL' ||
    value.category !== 'ALL' ||
    value.priority !== 'ALL' ||
    value.from !== ''

  return (
    <div className="grid gap-3">
      {quickStatuses ? (
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {quickStatuses.map((status) => {
            const active = value.status === status
            return (
              <button
                key={status}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  set('status', status)
                }}
                className={cn(
                  'shrink-0 rounded-full border px-3 py-1.5 text-[12.5px] font-medium transition-colors duration-150',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600',
                  active
                    ? 'border-brand-600 bg-brand-50 text-brand-700'
                    : 'border-ink-200 bg-surface text-ink-600 hover:bg-ink-50',
                )}
              >
                {status === 'ALL' ? 'All' : STATUS_META[status].label}
              </button>
            )
          })}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[13rem] flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={value.query}
            onChange={(event) => {
              set('query', event.target.value)
            }}
            placeholder="Search by title, reference or location"
            aria-label="Search complaints"
            className="pl-9"
          />
        </div>

        <Select
          value={value.status}
          onValueChange={(next) => {
            set('status', next as ComplaintStatus | 'ALL')
          }}
        >
          <SelectTrigger className="w-[10.5rem]" aria-label="Filter by status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All statuses</SelectItem>
            {COMPLAINT_STATUSES.map((status) => (
              <SelectItem key={status} value={status}>
                {STATUS_META[status].label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={value.category}
          onValueChange={(next) => {
            set('category', next as CategoryId | 'ALL')
          }}
        >
          <SelectTrigger className="w-[10rem]" aria-label="Filter by category">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All categories</SelectItem>
            {CATEGORY_ORDER.map((category) => (
              <SelectItem key={category} value={category}>
                {CATEGORY_META[category].label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={value.priority}
          onValueChange={(next) => {
            set('priority', next as Priority | 'ALL')
          }}
        >
          <SelectTrigger className="w-[8.5rem]" aria-label="Filter by priority">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Any priority</SelectItem>
            {PRIORITIES.map((priority) => (
              <SelectItem key={priority} value={priority}>
                {PRIORITY_META[priority].label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={value.from || 'ANY'}
          onValueChange={(next) => {
            set('from', next === 'ANY' ? '' : next)
          }}
        >
          <SelectTrigger className="w-[9.5rem]" aria-label="Filter by date">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DATE_RANGES.map((range) => (
              <SelectItem key={range.label} value={range.value}>
                {range.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {isFiltered ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              onChange(emptyFilters)
            }}
          >
            <X aria-hidden="true" />
            Clear
          </Button>
        ) : null}
      </div>

      {resultCount !== undefined && isFiltered ? (
        <p aria-live="polite" className="text-[12.5px] text-ink-500">
          <span className="font-medium text-ink-700 tabular-nums">{resultCount}</span>{' '}
          {resultCount === 1 ? 'complaint matches' : 'complaints match'} these filters
        </p>
      ) : null}
    </div>
  )
}

/** Turn the "last N days" choice into the ISO lower bound the service expects. */
export function filtersToQuery(filters: FilterValues) {
  const from = filters.from
    ? new Date(Date.now() - Number(filters.from) * 24 * 3_600_000).toISOString()
    : undefined

  return {
    query: filters.query.trim() || undefined,
    status: filters.status,
    category: filters.category,
    priority: filters.priority,
    from,
  }
}
