import { describe, expect, it } from 'vitest'

import { complaintsToCsv } from '@/lib/csv'
import type { ComplaintView } from '@/types'

const view = (overrides: Partial<ComplaintView>): ComplaintView =>
  ({
    id: 'cmp-1',
    reference: 'CMP-2026-00001',
    title: 'Projector broken',
    description: '',
    category: 'INFRASTRUCTURE',
    block: 'CSE',
    status: 'SUBMITTED',
    priority: 'MEDIUM',
    privacy: 'ANONYMOUS',
    studentId: '',
    submittedAt: '2026-11-20T10:00:00.000Z',
    updatedAt: '2026-11-20T10:00:00.000Z',
    attachments: [],
    timeline: [],
    messages: [],
    internalNotes: [],
    isOverdue: false,
    complainant: { role: 'STUDENT', displayName: 'Anonymous complainant' },
    ...overrides,
  }) as ComplaintView

describe('CSV export', () => {
  it('writes a header row, keeps withheld identities withheld and quotes commas', () => {
    const csv = complaintsToCsv([view({ title: 'Lab 3, projector broken' })])
    const [header, row] = csv.replace('﻿', '').trim().split('\r\n')
    expect(header.startsWith('Reference,Submitted,Block')).toBe(true)
    expect(row).toContain('"Lab 3, projector broken"')
    expect(row).toContain('Anonymous complainant')
  })

  it('defuses cells a spreadsheet would run as a formula', () => {
    const csv = complaintsToCsv([view({ title: '=HYPERLINK("http://evil")' })])
    expect(csv).toContain(`"'=HYPERLINK(""http://evil"")"`)
  })
})
