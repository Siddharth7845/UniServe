import type { Department } from '@/types'

/**
 * Handling departments. `firstResponseSla` / `resolutionSla` are in hours and
 * drive the deadline logic in the mock service.
 */
export const departments: Department[] = [
  {
    id: 'dept-grievance-cell',
    name: 'Grievance Cell',
    shortName: 'Grievance Cell',
    officerIds: ['staff-rahul', 'staff-kavita'],
    firstResponseSla: 12,
    resolutionSla: 72,
  },
  {
    id: 'dept-hostel',
    name: 'Hostel Administration',
    shortName: 'Hostel Admin',
    officerIds: ['staff-neha'],
    firstResponseSla: 24,
    resolutionSla: 72,
  },
  {
    id: 'dept-exam-cell',
    name: 'Examination Cell',
    shortName: 'Exam Cell',
    officerIds: ['staff-meera'],
    firstResponseSla: 48,
    resolutionSla: 120,
  },
  {
    id: 'dept-it',
    name: 'IT Services',
    shortName: 'IT Services',
    officerIds: ['staff-arjun'],
    firstResponseSla: 12,
    resolutionSla: 48,
  },
  {
    id: 'dept-infrastructure',
    name: 'Estate & Maintenance',
    shortName: 'Maintenance',
    officerIds: ['staff-suresh'],
    firstResponseSla: 24,
    resolutionSla: 96,
  },
  {
    id: 'dept-academics',
    name: 'Academic Affairs',
    shortName: 'Academics',
    officerIds: ['staff-vikram'],
    firstResponseSla: 48,
    resolutionSla: 120,
  },
  {
    id: 'dept-student-affairs',
    name: 'Student Affairs',
    shortName: 'Student Affairs',
    officerIds: ['staff-rahul'],
    firstResponseSla: 24,
    resolutionSla: 96,
  },
  {
    id: 'dept-finance',
    name: 'Finance Office',
    shortName: 'Finance',
    officerIds: ['staff-deepak'],
    firstResponseSla: 48,
    resolutionSla: 120,
  },
  {
    id: 'dept-library',
    name: 'Central Library',
    shortName: 'Library',
    officerIds: ['staff-deepak'],
    firstResponseSla: 48,
    resolutionSla: 96,
  },
  {
    id: 'dept-transport',
    name: 'Transport Office',
    shortName: 'Transport',
    officerIds: ['staff-suresh'],
    firstResponseSla: 24,
    resolutionSla: 72,
  },
  {
    id: 'dept-cse',
    name: 'Computer Science & Engineering',
    shortName: 'CSE',
    officerIds: ['staff-vikram'],
    firstResponseSla: 48,
    resolutionSla: 120,
  },
  {
    id: 'dept-ece',
    name: 'Electronics & Communication Engineering',
    shortName: 'ECE',
    officerIds: [],
    firstResponseSla: 48,
    resolutionSla: 120,
  },
  {
    id: 'dept-me',
    name: 'Mechanical Engineering',
    shortName: 'ME',
    officerIds: [],
    firstResponseSla: 48,
    resolutionSla: 120,
  },
  {
    id: 'dept-ee',
    name: 'Electrical Engineering',
    shortName: 'EE',
    officerIds: [],
    firstResponseSla: 48,
    resolutionSla: 120,
  },
  {
    id: 'dept-cse-block',
    name: 'CSE Block',
    shortName: 'CSE Block',
    officerIds: [],
    firstResponseSla: 24,
    resolutionSla: 96,
  },
  {
    id: 'dept-mba-block',
    name: 'MBA Block',
    shortName: 'MBA Block',
    officerIds: [],
    firstResponseSla: 24,
    resolutionSla: 96,
  },
  {
    id: 'dept-applied-science-block',
    name: 'Applied Science Block',
    shortName: 'Applied Science',
    officerIds: [],
    firstResponseSla: 24,
    resolutionSla: 96,
  },
  {
    id: 'dept-workshop',
    name: 'Workshop',
    shortName: 'Workshop',
    officerIds: [],
    firstResponseSla: 24,
    resolutionSla: 96,
  },
  {
    id: 'dept-campus',
    name: 'Campus',
    shortName: 'Campus',
    officerIds: [],
    firstResponseSla: 24,
    resolutionSla: 96,
  },
  {
    id: 'dept-hostel-area',
    name: 'Hostel',
    shortName: 'Hostel',
    officerIds: [],
    firstResponseSla: 24,
    resolutionSla: 72,
  },
]

export const departmentById = new Map(departments.map((d) => [d.id, d]))

export function departmentName(id?: string): string {
  if (!id) return 'Unassigned'
  return departmentById.get(id)?.name ?? 'Unknown department'
}

export function departmentShortName(id?: string): string {
  if (!id) return 'Unassigned'
  return departmentById.get(id)?.shortName ?? 'Unknown'
}

const ASSIGNMENT_IDS = [
  'dept-cse-block',
  'dept-mba-block',
  'dept-applied-science-block',
  'dept-workshop',
  'dept-campus',
  'dept-hostel-area',
]

/** Departments that actually handle complaints (excludes academic branches). */
export const handlingDepartments = departments.filter(
  (d) => !['dept-cse', 'dept-ece', 'dept-me', 'dept-ee', ...ASSIGNMENT_IDS].includes(d.id),
)

/**
 * Locations an administrator can pick in the Assign dialog. Kept separate from
 * `handlingDepartments` so existing complaints, users and routing defaults that
 * reference the older departments keep resolving.
 */
export const assignmentDepartments = ASSIGNMENT_IDS.map((id) => departmentById.get(id)!)
