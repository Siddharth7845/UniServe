import { userById } from '@/data/users'
import { BLOCK_META, CATEGORY_META, OUTCOME_META, PRIORITY_META, PRIVACY_META, ROLE_META, STATUS_META } from '@/lib/constants'
import type { ComplaintView } from '@/types'

/**
 * Spreadsheet export of the complaint queue. It is built from the same views
 * the screen shows, so it can never contain more than the person exporting is
 * allowed to see: anonymous and confidential complainants stay withheld.
 */

const iso = (value?: string) => (value ? new Date(value).toLocaleString('en-IN') : '')

const COLUMNS: { header: string; value: (complaint: ComplaintView) => string | number | undefined }[] = [
  { header: 'Reference', value: (c) => c.reference },
  { header: 'Submitted', value: (c) => iso(c.submittedAt) },
  { header: 'Block', value: (c) => (c.block ? BLOCK_META[c.block].label : '') },
  { header: 'Type', value: (c) => c.typeLabel ?? CATEGORY_META[c.category].label },
  { header: 'Category', value: (c) => CATEGORY_META[c.category].label },
  { header: 'Title', value: (c) => c.title },
  { header: 'Status', value: (c) => STATUS_META[c.status].label },
  { header: 'Priority', value: (c) => PRIORITY_META[c.priority].label },
  { header: 'Privacy', value: (c) => PRIVACY_META[c.privacy].label },
  { header: 'Complainant', value: (c) => c.complainant.displayName },
  { header: 'URN / employee ID', value: (c) => c.complainant.identity?.studentId ?? c.complainant.identity?.employeeId },
  { header: 'Filed by', value: (c) => ROLE_META[c.complainant.role].label },
  { header: 'Handled by', value: (c) => (c.assignedToId ? userById.get(c.assignedToId)?.name ?? c.assignedToId : '') },
  { header: 'Deadline', value: (c) => (c.status === 'RESOLVED' || c.status === 'CLOSED' ? '' : iso(c.dueAt)) },
  { header: 'Overdue', value: (c) => (c.isOverdue ? 'Yes' : 'No') },
  { header: 'First response', value: (c) => iso(c.firstRespondedAt) },
  { header: 'Resolved', value: (c) => iso(c.resolvedAt) },
  { header: 'Closed', value: (c) => iso(c.closedAt) },
  { header: 'Outcome', value: (c) => (c.investigation?.outcome ? OUTCOME_META[c.investigation.outcome].label : '') },
  { header: 'Escalated', value: (c) => (c.transfer ? (c.transfer.automatic ? 'Automatically (missed deadline)' : 'By the department') : '') },
  { header: 'Times reopened', value: (c) => c.reopenCount ?? 0 },
  { header: 'Also reported by', value: (c) => c.supporterCount ?? 0 },
  { header: 'Rating (1–5)', value: (c) => c.satisfactionRating },
]

function cell(value: string | number | undefined): string {
  const text = value === undefined || value === null ? '' : String(value)
  /* Quote everything that needs it, and defuse cells a spreadsheet would run as a formula. */
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
  return /[",\n\r]/.test(safe) || safe !== text ? `"${safe.replace(/"/g, '""')}"` : safe
}

export function complaintsToCsv(complaints: ComplaintView[]): string {
  const rows = [COLUMNS.map((column) => cell(column.header)).join(',')]
  for (const complaint of complaints) rows.push(COLUMNS.map((column) => cell(column.value(complaint))).join(','))
  /* The byte-order mark makes Excel read the file as UTF-8 (names, ₹, curly quotes). */
  return `﻿${rows.join('\r\n')}\r\n`
}

/** Hands the browser a file to save. */
export function downloadText(filename: string, text: string, type = 'text/csv;charset=utf-8'): void {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
