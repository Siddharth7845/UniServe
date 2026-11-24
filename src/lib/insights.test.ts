import { describe, expect, it } from 'vitest'

import { computeInsights, monthPeriod } from '@/lib/insights'
import type { InsightSource } from '@/lib/insights'
import { findSimilar, isOpenForMeToo, titleSimilarity } from '@/lib/similarity'

const NOW = new Date('2026-11-20T12:00:00')
const hoursAgo = (hours: number) => new Date(NOW.getTime() - hours * 3_600_000).toISOString()
const hoursAhead = (hours: number) => new Date(NOW.getTime() + hours * 3_600_000).toISOString()

const options = {
  blocks: [
    { id: 'CSE', label: 'CSE' },
    { id: 'HOSTEL', label: 'Hostel' },
  ],
  categoryLabel: (category: string) => category,
  openStatuses: ['SUBMITTED', 'UNDER_REVIEW', 'ASSIGNED', 'INVESTIGATION', 'ACTION_REQUIRED', 'RESOLVED', 'REOPENED'],
  now: NOW,
}

let counter = 0
function complaint(overrides: Partial<InsightSource>): InsightSource {
  counter += 1
  return {
    reference: `CMP-2026-${String(counter).padStart(5, '0')}`,
    submittedAt: hoursAgo(48),
    status: 'SUBMITTED',
    block: 'CSE',
    category: 'INFRASTRUCTURE',
    typeLabel: 'Lab equipment',
    ...overrides,
  }
}

describe('performance figures', () => {
  it('measures first responses against the deadline in force when the clock started', () => {
    const insights = computeInsights(
      [
        /* Replied after 10 hours with a 24-hour window: on time. */
        complaint({ clockStartedAt: hoursAgo(48), firstRespondedAt: hoursAgo(38), firstResponseDueAt: hoursAgo(24) }),
        /* Replied after 30 hours: late. */
        complaint({ clockStartedAt: hoursAgo(48), firstRespondedAt: hoursAgo(18), firstResponseDueAt: hoursAgo(24) }),
        /* An old record with no recorded deadline is left out of the rate. */
        complaint({ firstRespondedAt: hoursAgo(40) }),
      ],
      options,
    )
    expect(insights.firstResponse.onTimeRate).toBe(50)
    expect(insights.firstResponse.measured).toBe(2)
    expect(insights.firstResponse.medianHours).toBe(10)
  })

  it('reports resolved-on-time, ratings, escalations and reopenings per department', () => {
    const insights = computeInsights(
      [
        complaint({ status: 'CLOSED', resolvedAt: hoursAgo(10), dueAt: hoursAgo(5), closedAt: hoursAgo(2), satisfactionRating: 4 }),
        complaint({ status: 'CLOSED', resolvedAt: hoursAgo(10), dueAt: hoursAgo(20), closedAt: hoursAgo(2), satisfactionRating: 2 }),
        complaint({ block: 'HOSTEL', status: 'ASSIGNED', dueAt: hoursAgo(1), transfer: { automatic: true } }),
        complaint({ block: 'HOSTEL', status: 'REOPENED', reopenCount: 1, dueAt: hoursAhead(10) }),
      ],
      options,
    )
    expect(insights.resolution.onTimeRate).toBe(50)
    expect(insights.satisfaction.average).toBe(3)
    expect(insights.autoEscalated).toBe(1)
    expect(insights.reopened).toBe(1)
    const hostel = insights.departments.find((row) => row.key === 'HOSTEL')
    expect(hostel).toMatchObject({ total: 2, open: 2, overdue: 1 })
    const novemberRatings = insights.satisfaction.byMonth.at(-1)
    expect(novemberRatings).toMatchObject({ key: '2026-11', count: 2, average: 3 })
  })

  it('finds hotspots: the same issue in the same block three or more times, counting "me too"', () => {
    const insights = computeInsights(
      [
        complaint({ typeLabel: 'Lab equipment', supporters: ['a', 'b'] }),
        complaint({ typeLabel: 'Lab equipment' }),
        complaint({ typeLabel: 'Electrical equipment' }),
        /* Outside the 30-day window. */
        complaint({ typeLabel: 'Electrical equipment', submittedAt: hoursAgo(24 * 40) }),
        complaint({ typeLabel: 'Electrical equipment', submittedAt: hoursAgo(24 * 41) }),
      ],
      options,
    )
    expect(insights.hotspots).toHaveLength(1)
    expect(insights.hotspots[0]).toMatchObject({ issue: 'Lab equipment', reports: 4, complaints: 2 })
  })

  it('scopes counts to a report month', () => {
    const period = monthPeriod('2026-10')
    if (!period) throw new Error('bad month')
    const insights = computeInsights(
      [complaint({ submittedAt: '2026-10-05T10:00:00' }), complaint({ submittedAt: '2026-11-05T10:00:00' })],
      { ...options, period },
    )
    expect(insights.departments.find((row) => row.key === 'CSE')?.total).toBe(1)
    expect(monthPeriod('2026-13')).toBeNull()
  })
})

describe('"me too" matching', () => {
  const base = {
    block: 'HOSTEL',
    typeLabel: 'Water / Electricity',
    category: 'HOSTEL',
    privacy: 'NORMAL',
    status: 'ASSIGNED',
    submittedAt: hoursAgo(24),
    studentId: 'stu-other',
  }

  it('scores titles on shared meaningful words', () => {
    expect(titleSimilarity('No water in Hostel B taps', 'Water taps dry in hostel B')).toBeGreaterThan(0.3)
    expect(titleSimilarity('No water in Hostel B', 'Mess food is cold')).toBe(0)
  })

  it('never offers confidential, anonymous, person-related, closed or own complaints', () => {
    const now = NOW.getTime()
    expect(isOpenForMeToo({ ...base, reference: 'a', title: 'x' }, now)).toBe(true)
    expect(isOpenForMeToo({ ...base, reference: 'a', title: 'x', privacy: 'ANONYMOUS' }, now)).toBe(false)
    expect(isOpenForMeToo({ ...base, reference: 'a', title: 'x', privacy: 'CONFIDENTIAL' }, now)).toBe(false)
    expect(isOpenForMeToo({ ...base, reference: 'a', title: 'x', category: 'HARASSMENT' }, now)).toBe(false)
    expect(isOpenForMeToo({ ...base, reference: 'a', title: 'x', category: 'FACULTY' }, now)).toBe(false)
    expect(isOpenForMeToo({ ...base, reference: 'a', title: 'x', status: 'CLOSED' }, now)).toBe(false)

    const matches = findSimilar(
      [
        { ...base, reference: 'mine', title: 'No water in hostel taps', studentId: 'stu-me' },
        { ...base, reference: 'theirs', title: 'Hostel taps have no water' },
      ],
      { block: 'HOSTEL', typeLabel: 'Water / Electricity', title: 'No water from the taps', viewerId: 'stu-me', now },
    )
    expect(matches.map((match) => match.complaint.reference)).toEqual(['theirs'])
  })
})
