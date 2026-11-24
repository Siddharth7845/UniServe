import { describe, expect, it } from 'vitest'

import { checkStudyDetails, findProgramme, ordinalYear, suggestBatch } from '@/lib/programmes'

describe('checkStudyDetails', () => {
  it('accepts a B.Tech student with a real branch and year', () => {
    const result = checkStudyDetails({ course: 'B.Tech', branch: 'Information Technology', year: '2' })
    expect(result).toEqual({
      ok: true,
      value: { course: 'B.Tech', branch: 'Information Technology', year: 2, programme: 'B.Tech Information Technology' },
    })
  })

  it('needs a branch for B.Tech but not for BBA', () => {
    expect(checkStudyDetails({ course: 'B.Tech', year: '1' })).toEqual({ ok: false, error: 'Choose your branch.' })
    const bba = checkStudyDetails({ course: 'BBA', branch: 'ignored', year: '3' })
    expect(bba.ok && bba.value).toEqual({ course: 'BBA', branch: undefined, year: 3, programme: 'BBA' })
  })

  it('refuses unknown courses and years past the programme length', () => {
    expect(checkStudyDetails({ course: 'B.Sc', year: '1' }).ok).toBe(false)
    expect(checkStudyDetails({ course: 'MBA', year: '3' })).toEqual({ ok: false, error: 'Choose your year of study.' })
    expect(checkStudyDetails({ course: 'B.Arch', year: '5' }).ok).toBe(true)
  })
})

describe('helpers', () => {
  it('suggests the admission batch from the year of study (sessions start in July)', () => {
    const btech = findProgramme('B.Tech')!
    expect(suggestBatch(btech, 3, new Date(2026, 10, 24))).toBe('2024-2028')
    expect(suggestBatch(btech, 1, new Date(2027, 2, 1))).toBe('2026-2030')
  })

  it('writes ordinal years', () => {
    expect([1, 2, 3, 4, 5].map(ordinalYear)).toEqual(['1st year', '2nd year', '3rd year', '4th year', '5th year'])
  })
})
