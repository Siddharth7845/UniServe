/**
 * Date helpers. Everything in the app stores ISO strings and formats at the
 * edge, so the mock data and a future API behave identically.
 */

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** "24 Aug 2026" */
export function formatDate(iso?: string): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

/** "24 Aug, 10:32 AM" */
export function formatDateTime(iso?: string): string {
  if (!iso) return '—'
  const date = new Date(iso)
  const day = date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
  const time = date.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
  return `${day}, ${time}`
}

/** "10:32 AM" */
export function formatTime(iso?: string): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
}

/** "24 Aug 2026, 10:32 AM" — used in audit logs and tooltips. */
export function formatFull(iso?: string): string {
  if (!iso) return '—'
  return `${formatDate(iso)}, ${formatTime(iso)}`
}

/** "Just now", "12 minutes ago", "2 hours ago", "Yesterday", "3 days ago". */
export function relativeTime(iso?: string, now: Date = new Date()): string {
  if (!iso) return '—'
  const then = new Date(iso).getTime()
  const diff = now.getTime() - then

  if (diff < 0) return formatDateTime(iso)
  if (diff < MINUTE) return 'Just now'
  if (diff < HOUR) {
    const mins = Math.floor(diff / MINUTE)
    return `${mins} minute${mins === 1 ? '' : 's'} ago`
  }
  if (diff < DAY) {
    const hours = Math.floor(diff / HOUR)
    return `${hours} hour${hours === 1 ? '' : 's'} ago`
  }
  if (isYesterday(iso, now)) return 'Yesterday'
  const days = Math.floor(diff / DAY)
  if (days < 7) return `${days} days ago`
  if (days < 30) {
    const weeks = Math.floor(days / 7)
    return `${weeks} week${weeks === 1 ? '' : 's'} ago`
  }
  return formatDate(iso)
}

export function isToday(iso?: string, now: Date = new Date()): boolean {
  if (!iso) return false
  const date = new Date(iso)
  return (
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear()
  )
}

export function isYesterday(iso?: string, now: Date = new Date()): boolean {
  if (!iso) return false
  const yesterday = new Date(now.getTime() - DAY)
  const date = new Date(iso)
  return (
    date.getDate() === yesterday.getDate() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getFullYear() === yesterday.getFullYear()
  )
}

/** Hours from now until `iso`. Negative when the date has passed. */
export function hoursUntil(iso?: string, now: Date = new Date()): number {
  if (!iso) return Number.POSITIVE_INFINITY
  return (new Date(iso).getTime() - now.getTime()) / HOUR
}

export function isOverdue(dueAt?: string, now: Date = new Date()): boolean {
  if (!dueAt) return false
  return new Date(dueAt).getTime() < now.getTime()
}

/**
 * Student-facing deadline copy. Deliberately soft: we promise a window, not a
 * precise minute, and we never leave the student guessing.
 */
export function dueLabel(dueAt?: string, now: Date = new Date()): string {
  if (!dueAt) return 'No deadline set'
  const hours = hoursUntil(dueAt, now)

  if (hours < 0) {
    const overdue = Math.abs(hours)
    if (overdue < 24) return `Overdue by ${Math.max(1, Math.round(overdue))}h`
    return `Overdue by ${Math.round(overdue / 24)}d`
  }
  if (hours < 1) return 'Due within the hour'
  if (hours < 24) return `Within ${Math.ceil(hours)} hours`
  if (hours < 48) return 'Within 24 hours'
  return `By ${formatDate(dueAt)}`
}

/** Compact deadline copy for dense staff tables: "4h", "2d", "-6h". */
export function dueShort(dueAt?: string, now: Date = new Date()): string {
  if (!dueAt) return '—'
  const hours = hoursUntil(dueAt, now)
  const sign = hours < 0 ? '-' : ''
  const abs = Math.abs(hours)
  if (abs < 1) return `${sign}${Math.max(1, Math.round(abs * 60))}m`
  if (abs < 48) return `${sign}${Math.round(abs)}h`
  return `${sign}${Math.round(abs / 24)}d`
}

/** "38h" -> "1d 14h"; used for average resolution time. */
export function formatDuration(hours: number): string {
  if (!Number.isFinite(hours)) return '—'
  if (hours < 1) return `${Math.round(hours * 60)} min`
  if (hours < 24) return `${hours.toFixed(hours < 10 ? 1 : 0)} hrs`
  const days = Math.floor(hours / 24)
  const rest = Math.round(hours % 24)
  return rest === 0 ? `${days}d` : `${days}d ${rest}h`
}

/** Greeting based on local time of day. */
export function greeting(now: Date = new Date()): string {
  const hour = now.getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

/** Value for `<input type="datetime-local">`. */
export function toDateTimeLocal(iso?: string): string {
  if (!iso) return ''
  const date = new Date(iso)
  const pad = (value: number) => value.toString().padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`
}

/** Groups a timestamp into "Today" / "Yesterday" / "Earlier". */
export function dayBucket(iso: string, now: Date = new Date()): string {
  if (isToday(iso, now)) return 'Today'
  if (isYesterday(iso, now)) return 'Yesterday'
  const diffDays = Math.floor((now.getTime() - new Date(iso).getTime()) / DAY)
  if (diffDays < 7) return 'This week'
  return 'Earlier'
}

/* ------------------------------------------------- mock-data time helpers */

/** Shift a date by hours; used to anchor mock data to the current session. */
export function hoursAgo(hours: number, from: Date = new Date()): string {
  return new Date(from.getTime() - hours * HOUR).toISOString()
}

export function hoursFromNow(hours: number, from: Date = new Date()): string {
  return new Date(from.getTime() + hours * HOUR).toISOString()
}

export function daysAgo(days: number, from: Date = new Date()): string {
  return hoursAgo(days * 24, from)
}
