/**
 * Performance figures for the analytics page and the monthly report.
 *
 * A pure function over stored complaints, mirrored line for line by
 * `server/src/lib/insights.js` so the demo and the real API agree. Nothing here
 * identifies a complainant: it only counts, times and averages.
 */
import type {
  ComplaintInsights,
  DepartmentPerformance,
  Hotspot,
  SatisfactionPoint,
} from '@/types'

/** The fields the calculation reads. Both the demo records and the API documents have them. */
export interface InsightSource {
  reference: string
  submittedAt: string
  status: string
  block?: string
  category: string
  typeLabel?: string
  clockStartedAt?: string
  firstRespondedAt?: string
  firstResponseDueAt?: string
  resolvedAt?: string
  closedAt?: string
  dueAt?: string
  satisfactionRating?: number
  transfer?: { automatic?: boolean }
  reopenCount?: number
  supporters?: string[]
}

export interface InsightOptions {
  blocks: { id: string; label: string }[]
  categoryLabel: (category: string) => string
  /** Statuses that still count as open work. */
  openStatuses: string[]
  now?: Date
  /**
   * Report period: counts, departments and hotspots cover complaints submitted in
   * it. Omitted: counts cover everything and hotspots the last 30 days.
   * Satisfaction always shows the six months up to the period's end.
   */
  period?: { start: Date; end: Date }
}

const HOUR = 3_600_000
const DAY = 24 * HOUR

const time = (iso?: string) => (iso ? new Date(iso).getTime() : Number.NaN)
const percent = (part: number, whole: number) => (whole === 0 ? null : Math.round((part / whole) * 100))
const round1 = (value: number) => Math.round(value * 10) / 10

function median(values: number[]): number | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return round1(sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2)
}

function average(values: number[]): number | null {
  if (values.length === 0) return null
  return round1(values.reduce((sum, value) => sum + value, 0) / values.length)
}

/** Hours from the start of the clock to the first visible response, when both are known. */
function firstResponseHours(complaint: InsightSource): number | undefined {
  const start = time(complaint.clockStartedAt ?? complaint.submittedAt)
  const responded = time(complaint.firstRespondedAt)
  if (Number.isNaN(start) || Number.isNaN(responded)) return undefined
  return Math.max(0, (responded - start) / HOUR)
}

/** True / false when it can be judged, undefined when the record predates the measurement. */
function firstResponseOnTime(complaint: InsightSource): boolean | undefined {
  if (!complaint.firstRespondedAt || !complaint.firstResponseDueAt) return undefined
  return time(complaint.firstRespondedAt) <= time(complaint.firstResponseDueAt)
}

function resolvedOnTime(complaint: InsightSource): boolean | undefined {
  if (!complaint.resolvedAt || !complaint.dueAt) return undefined
  return time(complaint.resolvedAt) <= time(complaint.dueAt)
}

function performanceOf(complaints: InsightSource[], open: Set<string>, now: number) {
  const firstJudged = complaints.map(firstResponseOnTime).filter((value) => value !== undefined)
  const resolvedJudged = complaints.map(resolvedOnTime).filter((value) => value !== undefined)
  const hours = complaints.map(firstResponseHours).filter((value): value is number => value !== undefined)
  const ratings = complaints
    .map((complaint) => complaint.satisfactionRating)
    .filter((value): value is number => typeof value === 'number')
  return {
    total: complaints.length,
    open: complaints.filter((complaint) => open.has(complaint.status)).length,
    overdue: complaints.filter(
      (complaint) =>
        open.has(complaint.status) &&
        complaint.status !== 'RESOLVED' &&
        complaint.dueAt !== undefined &&
        time(complaint.dueAt) < now,
    ).length,
    firstResponseOnTimeRate: percent(firstJudged.filter(Boolean).length, firstJudged.length),
    firstJudged: firstJudged.length,
    resolvedOnTimeRate: percent(resolvedJudged.filter(Boolean).length, resolvedJudged.length),
    resolvedJudged: resolvedJudged.length,
    medianFirstResponseHours: median(hours),
    averageRating: average(ratings),
    ratings: ratings.length,
  }
}

function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

function monthLabel(date: Date): string {
  return date.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
}

export function computeInsights(all: InsightSource[], options: InsightOptions): ComplaintInsights {
  const now = (options.now ?? new Date()).getTime()
  const open = new Set(options.openStatuses)
  const period = options.period ?? { start: new Date(now - 30 * DAY), end: new Date(now) }
  const inPeriod = (complaint: InsightSource) => {
    const submitted = time(complaint.submittedAt)
    return submitted >= period.start.getTime() && submitted < period.end.getTime()
  }

  /* With a report period, the counts cover complaints submitted in it; otherwise everything. */
  const scoped = options.period ? all.filter(inPeriod) : all
  const overall = performanceOf(scoped, open, now)

  const departments: DepartmentPerformance[] = options.blocks.map((block) => {
    const own = scoped.filter((complaint) => complaint.block === block.id)
    const figures = performanceOf(own, open, now)
    return {
      key: block.id,
      label: block.label,
      total: figures.total,
      open: figures.open,
      overdue: figures.overdue,
      firstResponseOnTimeRate: figures.firstResponseOnTimeRate,
      resolvedOnTimeRate: figures.resolvedOnTimeRate,
      medianFirstResponseHours: figures.medianFirstResponseHours,
      averageRating: figures.averageRating,
      ratings: figures.ratings,
    }
  })

  /* Hotspots: the same issue in the same block, reported at least three times
     (counting people who said "me too") within the period. */
  const groups = new Map<string, InsightSource[]>()
  for (const complaint of all.filter(inPeriod)) {
    if (!complaint.block) continue
    const issue = complaint.typeLabel ?? options.categoryLabel(complaint.category)
    const key = `${complaint.block}::${issue.toLowerCase()}`
    groups.set(key, [...(groups.get(key) ?? []), complaint])
  }
  const blockLabel = new Map(options.blocks.map((block) => [block.id, block.label]))
  const hotspots: Hotspot[] = [...groups.entries()]
    .map(([key, items]) => {
      const first = items[0]
      const reports = items.reduce((sum, item) => sum + 1 + (item.supporters?.length ?? 0), 0)
      const latest = items.reduce((max, item) => (item.submittedAt > max ? item.submittedAt : max), first.submittedAt)
      return {
        key,
        blockLabel: blockLabel.get(first.block as string) ?? (first.block as string),
        issue: first.typeLabel ?? options.categoryLabel(first.category),
        reports,
        complaints: items.length,
        open: items.filter((item) => open.has(item.status)).length,
        latestAt: latest,
        references: items
          .slice()
          .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
          .slice(0, 5)
          .map((item) => item.reference),
      }
    })
    .filter((hotspot) => hotspot.reports >= 3)
    .sort((a, b) => b.reports - a.reports || b.latestAt.localeCompare(a.latestAt))
    .slice(0, 8)

  /* Satisfaction by the month the complaint was closed, six months up to the period's end. */
  const endMonth = new Date(period.end.getTime() - 1)
  const byMonth: SatisfactionPoint[] = Array.from({ length: 6 }, (_, index) => {
    const month = new Date(endMonth.getFullYear(), endMonth.getMonth() - (5 - index), 1)
    const key = monthKey(month)
    const ratings = all
      .filter(
        (complaint) =>
          typeof complaint.satisfactionRating === 'number' &&
          complaint.closedAt &&
          monthKey(new Date(complaint.closedAt)) === key,
      )
      .map((complaint) => complaint.satisfactionRating as number)
    return { key, label: monthLabel(month), average: average(ratings), count: ratings.length }
  })

  return {
    firstResponse: {
      medianHours: overall.medianFirstResponseHours,
      onTimeRate: overall.firstResponseOnTimeRate,
      measured: overall.firstJudged,
    },
    resolution: { onTimeRate: overall.resolvedOnTimeRate, measured: overall.resolvedJudged },
    autoEscalated: scoped.filter((complaint) => complaint.transfer?.automatic).length,
    reopened: scoped.filter((complaint) => (complaint.reopenCount ?? 0) > 0).length,
    satisfaction: { average: overall.averageRating, count: overall.ratings, byMonth },
    departments,
    hotspots,
  }
}

/** "2026-11" → the first instant of that month and of the next, in local time. */
export function monthPeriod(month: string): { start: Date; end: Date; label: string } | null {
  const match = /^(\d{4})-(\d{2})$/.exec(month)
  if (!match) return null
  const year = Number(match[1])
  const index = Number(match[2]) - 1
  if (index < 0 || index > 11) return null
  const start = new Date(year, index, 1)
  return {
    start,
    end: new Date(year, index + 1, 1),
    label: start.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
  }
}
