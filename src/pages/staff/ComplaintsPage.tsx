import { CopyX, Download, Inbox, MessageSquare, SearchX, XCircle } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'

import { ComplaintTable } from '@/components/complaints/ComplaintTable'
import { FilterBar, emptyFilters, filtersToQuery } from '@/components/complaints/FilterBar'
import type { FilterValues } from '@/components/complaints/FilterBar'
import { ErrorState } from '@/components/common/ErrorState'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Field } from '@/components/ui/label'
import { EmptyState } from '@/components/ui/empty-state'
import { Pagination } from '@/components/ui/pagination'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { LoadingRegion, Skeleton } from '@/components/ui/skeleton'
import { useAsync } from '@/hooks/useAsync'
import { useCurrentUser } from '@/hooks/useAuth'
import { useDebounced } from '@/hooks/useDebounced'
import { APP_NAME, BLOCK_META, REPLY_TEMPLATES, fillTemplate } from '@/lib/constants'
import { complaintsToCsv, downloadText } from '@/lib/csv'
import { canActOnComplaint, hasOversight } from '@/lib/permissions'
import { useIsMobile } from '@/hooks/useMediaQuery'
import { addMessage, closeComplaint, listComplaints, recordOutcome } from '@/services/complaints'
import { BLOCK_IDS } from '@/types'
import type { BlockId, ComplaintStatus, ComplaintView, User } from '@/types'

type Sort = 'due' | 'priority' | 'recent'

const SORTS: { value: Sort; label: string }[] = [
  { value: 'due', label: 'Deadline first' },
  { value: 'priority', label: 'Priority first' },
  { value: 'recent', label: 'Recently updated' },
]

export function StaffComplaintsPage() {
  const user = useCurrentUser()
  const [searchParams] = useSearchParams()

  useEffect(() => {
    document.title = `Complaints · ${APP_NAME}`
  }, [])

  const [filters, setFilters] = useState<FilterValues>({
    ...emptyFilters,
    query: searchParams.get('q') ?? '',
    status: (searchParams.get('status') as ComplaintStatus | null) ?? 'ALL',
  })
  const [block, setBlock] = useState<BlockId | 'ALL'>(() => {
    const fromUrl = searchParams.get('block')
    return BLOCK_IDS.includes(fromUrl as BlockId) ? (fromUrl as BlockId) : 'ALL'
  })
  const [transferredOnly, setTransferredOnly] = useState(searchParams.get('transferred') === '1')
  const [sort, setSort] = useState<Sort>('due')
  const [page, setPage] = useState(1)

  const debouncedQuery = useDebounced(filters.query, 250)
  const query = useMemo(
    () => ({
      ...filtersToQuery({ ...filters, query: debouncedQuery }),
      block: block === 'ALL' ? undefined : block,
      transferred: transferredOnly || undefined,
    }),
    [filters, debouncedQuery, block, transferredOnly],
  )

  const result = useAsync(
    () => listComplaints(user, { ...query, sort, page, pageSize: 12 }),
    [user.id, JSON.stringify(query), sort, page],
  )

  const items = result.data?.items ?? []
  const isMobile = useIsMobile()

  /* ---------------------------------------------------- bulk selection */
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [duplicateOpen, setDuplicateOpen] = useState(false)
  const [working, setWorking] = useState(false)
  const [exporting, setExporting] = useState(false)
  const selectionKey = `${JSON.stringify(query)}|${sort}|${page}`
  useEffect(() => {
    setSelected(new Set())
  }, [selectionKey])

  const chosen = items.filter((complaint) => selected.has(complaint.reference))

  /** Runs one action per selected complaint, then reports what happened. */
  const runBulk = async (
    label: string,
    eligible: (complaint: ComplaintView) => boolean,
    act: (complaint: ComplaintView) => Promise<unknown>,
  ) => {
    const targets = chosen.filter((complaint) => canActOnComplaint(user, complaint) && eligible(complaint))
    const skipped = chosen.length - targets.length
    setWorking(true)
    let done = 0
    const failed: string[] = []
    for (const complaint of targets) {
      try {
        await act(complaint)
        done += 1
      } catch {
        failed.push(complaint.reference)
      }
    }
    setWorking(false)
    setSelected(new Set())
    result.reload()
    const parts = [`${done} done`]
    if (skipped) parts.push(`${skipped} skipped (not eligible)`)
    if (failed.length) parts.push(`${failed.length} failed: ${failed.join(', ')}`)
    ;(failed.length ? toast.error : toast.success)(label, { description: parts.join(' · ') })
  }

  const acknowledge = () =>
    runBulk(
      'Acknowledgement sent',
      (complaint) => complaint.status !== 'RESOLVED' && complaint.status !== 'CLOSED',
      (complaint) =>
        addMessage(user, complaint.reference, fillTemplate(REPLY_TEMPLATES[0], complaint.reference)),
    )

  const closeResolved = () =>
    runBulk(
      'Resolved complaints closed',
      (complaint) => complaint.status === 'RESOLVED',
      (complaint) => closeComplaint(user, complaint.reference),
    )

  const markDuplicates = (original: string) =>
    runBulk(
      `Marked as duplicates of ${original}`,
      (complaint) =>
        complaint.reference !== original &&
        complaint.status !== 'RESOLVED' &&
        complaint.status !== 'CLOSED',
      (complaint) =>
        recordOutcome(user, complaint.reference, 'DUPLICATE', {
          findings: `The same problem was already reported (${original}) and is being dealt with there. If it is still happening after that is fixed, please submit a new complaint.`,
        }),
    )

  /** Every complaint matching the current filters, not just this page. */
  const exportCsv = async () => {
    setExporting(true)
    try {
      const all = await fetchAll(user, { ...query, sort })
      const stamp = new Date().toISOString().slice(0, 10)
      downloadText(`uniserve-complaints-${stamp}.csv`, complaintsToCsv(all))
      toast.success('Export ready', { description: `${all.length} complaints saved as a CSV file.` })
    } catch {
      toast.error('Export failed', { description: 'Please try again.' })
    } finally {
      setExporting(false)
    }
  }
  const isFiltered =
    JSON.stringify(filters) !== JSON.stringify(emptyFilters) || block !== 'ALL' || transferredOnly

  return (
    <div className="grid gap-5">
      <PageHeader
        title="Complaints"
        description={
          hasOversight(user.role)
            ? 'Every complaint across the institution, with the deadline and owner for each.'
            : `Complaints for the ${user.officerBlock ? BLOCK_META[user.officerBlock].label : 'your'} department.`
        }
      />

      <div className="grid gap-3">
        <FilterBar
          value={filters}
          onChange={(next) => {
            setFilters(next)
            setPage(1)
          }}
          resultCount={result.data?.total}
        />

        <div className="flex flex-wrap items-center gap-2">
          {hasOversight(user.role) ? (
            <>
              <Select
                value={block}
                onValueChange={(next) => {
                  setBlock(next as BlockId | 'ALL')
                  setPage(1)
                }}
              >
                <SelectTrigger size="sm" className="w-[13rem]" aria-label="Filter by department">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All departments</SelectItem>
                  {BLOCK_IDS.map((id) => (
                    <SelectItem key={id} value={id}>
                      {BLOCK_META[id].label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                variant={transferredOnly ? 'primary' : 'secondary'}
                size="sm"
                aria-pressed={transferredOnly}
                onClick={() => {
                  setTransferredOnly((current) => !current)
                  setPage(1)
                }}
              >
                Transferred to me
              </Button>
            </>
          ) : null}

          <Button
            variant="secondary"
            size="sm"
            loading={exporting}
            onClick={() => void exportCsv()}
            className="sm:order-last sm:ml-auto"
          >
            <Download aria-hidden="true" />
            Export CSV
          </Button>

          <Select
            value={sort}
            onValueChange={(next) => {
              setSort(next as Sort)
            }}
          >
            <SelectTrigger size="sm" className="w-[11rem]" aria-label="Sort complaints">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SORTS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {result.state === 'error' ? (
        <ErrorState error={result.error} onRetry={result.reload} context="the complaint queue" />
      ) : result.isFirstLoad ? (
        <Card>
          <LoadingRegion label="Loading complaints" className="p-4">
            {Array.from({ length: 8 }).map((_, index) => (
              <div key={index} className="mt-3 flex items-center gap-4 first:mt-0">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-3.5 flex-1" />
                <Skeleton className="h-5 w-20 rounded-full" />
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-3.5 w-12" />
              </div>
            ))}
          </LoadingRegion>
        </Card>
      ) : items.length === 0 ? (
        isFiltered ? (
          <EmptyState
            icon={SearchX}
            title="No complaints match these filters"
            description="Try widening the date range or clearing the department filter. A complaint reference always works as a search term."
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setFilters(emptyFilters)
                  setBlock('ALL')
                  setTransferredOnly(false)
                  setPage(1)
                }}
              >
                Clear filters
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={Inbox}
            title="The queue is empty"
            description="No complaints have been routed here yet. New submissions for your department appear here automatically."
          />
        )
      ) : (
        <Card className="overflow-hidden">
          {selected.size > 0 ? (
            <div
              role="region"
              aria-label="Bulk actions"
              className="flex flex-wrap items-center gap-2 border-b border-ink-200 bg-surface-sunken px-4 py-2.5"
            >
              <span className="mr-1 text-[12.5px] font-medium text-ink-800">
                {selected.size} selected
              </span>
              <Button size="sm" variant="secondary" loading={working} onClick={() => void acknowledge()}>
                <MessageSquare aria-hidden="true" />
                Send acknowledgement
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={working}
                onClick={() => {
                  setDuplicateOpen(true)
                }}
              >
                <CopyX aria-hidden="true" />
                Mark as duplicates…
              </Button>
              <Button size="sm" variant="secondary" loading={working} onClick={() => void closeResolved()}>
                <XCircle aria-hidden="true" />
                Close resolved
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={working}
                onClick={() => {
                  setSelected(new Set())
                }}
              >
                Clear
              </Button>
            </div>
          ) : null}
          <ComplaintTable
            complaints={items}
            variant="staff"
            selection={
              isMobile
                ? undefined
                : {
                    selected,
                    onToggle: (reference) => {
                      setSelected((current) => {
                        const next = new Set(current)
                        if (next.has(reference)) next.delete(reference)
                        else next.add(reference)
                        return next
                      })
                    },
                    onToggleAll: (references) => {
                      setSelected((current) =>
                        references.every((reference) => current.has(reference))
                          ? new Set()
                          : new Set(references),
                      )
                    },
                  }
            }
          />
          {result.data ? (
            <Pagination
              page={result.data.page}
              pageSize={result.data.pageSize}
              total={result.data.total}
              totalPages={result.data.totalPages}
              onPageChange={setPage}
            />
          ) : null}
        </Card>
      )}

      <DuplicateDialog
        open={duplicateOpen}
        onOpenChange={setDuplicateOpen}
        count={selected.size}
        onConfirm={(original) => {
          setDuplicateOpen(false)
          void markDuplicates(original)
        }}
      />
    </div>
  )
}

async function fetchAll(user: User, params: Record<string, unknown>): Promise<ComplaintView[]> {
  const all: ComplaintView[] = []
  for (let page = 1; ; page += 1) {
    const batch = await listComplaints(user, { ...params, page, pageSize: 100 })
    all.push(...batch.items)
    if (page >= batch.totalPages) return all
  }
}

function DuplicateDialog({
  open,
  onOpenChange,
  count,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  count: number
  onConfirm: (original: string) => void
}) {
  const [original, setOriginal] = useState('')
  const [error, setError] = useState<string>()

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Mark as duplicates</DialogTitle>
          <DialogDescription>
            Records a “Duplicate” outcome on the {count} selected complaint{count === 1 ? '' : 's'}.
            Each complainant is told the problem is being handled under the original reference.
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <Field
            label="Original complaint reference"
            htmlFor="duplicate-of"
            hint="The complaint that stays open, for example CMP-2026-00142."
            error={error}
          >
            <Input
              id="duplicate-of"
              value={original}
              onChange={(event) => {
                setOriginal(event.target.value.toUpperCase())
                setError(undefined)
              }}
            />
          </Field>
        </DialogBody>
        <DialogFooter>
          <Button
            variant="ghost"
            onClick={() => {
              onOpenChange(false)
            }}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              const reference = original.trim()
              if (!/^CMP-\d{4}-\d{5}$/.test(reference)) {
                setError('Enter a reference like CMP-2026-00142.')
                return
              }
              onConfirm(reference)
            }}
          >
            Mark as duplicates
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
