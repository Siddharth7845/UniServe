import { clsx } from 'clsx'
import type { ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** Merge conditional class names, letting later Tailwind utilities win. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Two-letter initials from a display name. */
export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

/** Human file size: 1024 -> "1 KB". */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB']
  let value = bytes / 1024
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${units[unit]}`
}

/** Short label for a MIME type, e.g. "PDF", "PNG", "DOCX". */
export function fileKind(mimeType: string, filename?: string): string {
  const map: Record<string, string> = {
    'application/pdf': 'PDF',
    'image/png': 'PNG',
    'image/jpeg': 'JPG',
    'image/webp': 'WEBP',
    'application/msword': 'DOC',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'DOCX',
    'application/vnd.ms-excel': 'XLS',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'XLSX',
    'text/plain': 'TXT',
  }
  if (map[mimeType]) return map[mimeType]
  const ext = filename?.split('.').pop()
  return ext ? ext.toUpperCase() : 'FILE'
}

/** Truncate on a word boundary. */
export function truncate(text: string, max: number): string {
  if (text.length <= max) return text
  const cut = text.slice(0, max)
  const lastSpace = cut.lastIndexOf(' ')
  return `${cut.slice(0, lastSpace > max * 0.6 ? lastSpace : max).trimEnd()}…`
}

/** Percentage with no decimal noise: 0.8734 -> "87%". */
export function percent(value: number, digits = 0): string {
  return `${(value * 100).toFixed(digits)}%`
}

/** Stable pseudo-random id for client-created records. */
let idCounter = 0
export function localId(prefix = 'tmp'): string {
  idCounter += 1
  return `${prefix}-${idCounter.toString().padStart(4, '0')}`
}

/**
 * Sleep helper used by the mock service layer to simulate latency.
 * Uses the global timer rather than `window` so the service layer stays
 * importable outside a browser (tests, and any future SSR).
 */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

/** Sort helper that keeps `undefined` last. */
export function byDateDesc<T>(pick: (item: T) => string | undefined) {
  return (a: T, b: T) => {
    const left = pick(a)
    const right = pick(b)
    if (!left) return 1
    if (!right) return -1
    return right.localeCompare(left)
  }
}
