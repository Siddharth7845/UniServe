/**
 * The programmes GNDEC offers, from the college's Information Brochure 2026
 * ("Academic Programmes", page 15) and the School of Architecture.
 *
 * This file is shared: `npm run sync:server` compiles it to
 * `server/src/lib/programmes.js`, so the sign-up form and the API check
 * students against the same list. Edit it here, then run the sync.
 */

export interface Programme {
  /** Stored on the student record as `course`, e.g. "B.Tech". */
  id: string
  /** Shown in the course list. */
  label: string
  /** Length of the programme in years; the year-of-study list runs 1..years. */
  years: number
  /** What the second choice is called for this programme, when it has one. */
  branchLabel?: 'Branch' | 'Specialisation' | 'Course' | 'Faculty'
  branches?: string[]
  level: 'UG' | 'PG' | 'Doctoral'
}

export const PROGRAMMES: Programme[] = [
  {
    id: 'B.Tech',
    label: 'B.Tech (Bachelor of Technology)',
    years: 4,
    level: 'UG',
    branchLabel: 'Branch',
    branches: [
      'Civil Engineering',
      'Computer Science and Engineering',
      'Electrical Engineering',
      'Electronics and Communication Engineering',
      'Information Technology',
      'Mechanical Engineering',
      'Robotics and Artificial Intelligence',
    ],
  },
  { id: 'B.Arch', label: 'B.Arch (Bachelor of Architecture)', years: 5, level: 'UG' },
  { id: 'BCA', label: 'BCA (Bachelor of Computer Applications)', years: 3, level: 'UG' },
  { id: 'BBA', label: 'BBA (Bachelor of Business Administration)', years: 3, level: 'UG' },
  { id: 'B.Voc (Interior Design)', label: 'B.Voc (Interior Design)', years: 3, level: 'UG' },
  { id: 'B.Com (Entrepreneurship)', label: 'B.Com (Entrepreneurship)', years: 3, level: 'UG' },
  {
    id: 'M.Tech',
    label: 'M.Tech (Master of Technology)',
    years: 2,
    level: 'PG',
    branchLabel: 'Specialisation',
    branches: [
      'Computer Science and Engineering',
      'Computer Science and Information Technology',
      'Electronics and Communication Engineering',
      'Environmental Science and Engineering',
      'Power Engineering',
      'Production Engineering',
      'Structural Engineering',
    ],
  },
  { id: 'MBA', label: 'MBA (Master of Business Administration)', years: 2, level: 'PG' },
  {
    id: 'MBA (IE&VD)',
    label: 'MBA (Innovation, Entrepreneurship & Venture Development)',
    years: 2,
    level: 'PG',
  },
  { id: 'MCA', label: 'MCA (Master of Computer Applications)', years: 2, level: 'PG' },
  {
    id: 'PG Diploma',
    label: 'PG / Advanced Diploma (1 year)',
    years: 1,
    level: 'PG',
    branchLabel: 'Course',
    branches: [
      'Data Science and Analytics',
      'E-Mobility',
      'Industrial Safety (Advanced Diploma)',
      'Machine Learning and Artificial Intelligence',
      'Project Management',
      'Smart Manufacturing',
      'VLSI Design',
    ],
  },
  {
    id: 'Ph.D',
    label: 'Ph.D (Doctor of Philosophy)',
    years: 6,
    level: 'Doctoral',
    branchLabel: 'Faculty',
    branches: [
      'Business Administration',
      'Civil Engineering',
      'Computer Science and Engineering',
      'Electrical Engineering',
      'Electronics and Communication Engineering',
      'Mechanical Engineering',
    ],
  },
]

export function findProgramme(id: string | undefined): Programme | undefined {
  return PROGRAMMES.find((programme) => programme.id === id)
}

/** "1st year", "2nd year", … */
export function ordinalYear(year: number): string {
  const suffix = year === 1 ? 'st' : year === 2 ? 'nd' : year === 3 ? 'rd' : 'th'
  return `${year}${suffix} year`
}

/**
 * The admission batch implied by the year of study, e.g. a 3rd-year B.Tech
 * student in November 2026 is batch "2024-2028". Sessions start in July.
 * A suggestion only: students who joined late or are repeating edit it.
 */
export function suggestBatch(programme: Programme, year: number, today = new Date()): string {
  const sessionStart = today.getMonth() >= 6 ? today.getFullYear() : today.getFullYear() - 1
  const admitted = sessionStart - (year - 1)
  return `${admitted}-${admitted + programme.years}`
}

export interface StudyDetails {
  course: string
  branch?: string
  year: number
  /** Readable summary kept on the record, e.g. "B.Tech Computer Science and Engineering". */
  programme: string
}

/**
 * Checks a sign-up's course, branch and year against the list. Returns the
 * cleaned details, or a message to show the student.
 */
export function checkStudyDetails(input: {
  course?: unknown
  branch?: unknown
  year?: unknown
}): { ok: true; value: StudyDetails } | { ok: false; error: string } {
  const programme = findProgramme(typeof input.course === 'string' ? input.course.trim() : undefined)
  if (!programme) return { ok: false, error: 'Choose your course.' }

  let branch: string | undefined
  if (programme.branches) {
    const wanted = typeof input.branch === 'string' ? input.branch.trim() : ''
    branch = programme.branches.find((candidate) => candidate === wanted)
    if (!branch) {
      return { ok: false, error: `Choose your ${(programme.branchLabel ?? 'branch').toLowerCase()}.` }
    }
  }

  const year = Number(input.year)
  if (!Number.isInteger(year) || year < 1 || year > programme.years) {
    return { ok: false, error: 'Choose your year of study.' }
  }

  return {
    ok: true,
    value: {
      course: programme.id,
      branch,
      year,
      programme: branch ? `${programme.id} ${branch}` : programme.id,
    },
  }
}
