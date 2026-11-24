import type { BlockId, Role, User } from '@/types'

/**
 * Mock directory. In production this comes from the college identity provider;
 * here it backs the demo role switcher on the login screen.
 */
export const users: User[] = [
  /* ------------------------------------------------------------- students */
  {
    id: 'stu-aarav',
    name: 'Aarav Sharma',
    email: 'aarav.sharma@gndec.ac.in',
    role: 'STUDENT',
    studentId: '2315179',
    programme: 'B.Tech Computer Science & Engineering',
    year: 3,
    departmentId: 'dept-cse',
    hostelBlock: 'Block B',
    phone: '+91 98xxx 41207',
    initials: 'AS',
  },
  {
    id: 'stu-priya',
    name: 'Priya Singh',
    email: 'priya.singh@gndec.ac.in',
    role: 'STUDENT',
    studentId: '2315204',
    programme: 'B.Tech Electronics & Communication',
    year: 2,
    departmentId: 'dept-ece',
    hostelBlock: 'Block D (Girls)',
    phone: '+91 97xxx 88410',
    initials: 'PS',
  },
  {
    id: 'stu-rohan',
    name: 'Rohan Verma',
    email: 'rohan.verma@gndec.ac.in',
    role: 'STUDENT',
    studentId: '2314088',
    programme: 'B.Tech Mechanical Engineering',
    year: 4,
    departmentId: 'dept-me',
    phone: '+91 99xxx 20135',
    initials: 'RV',
  },
  {
    id: 'stu-simran',
    name: 'Simran Kaur',
    email: 'simran.kaur@gndec.ac.in',
    role: 'STUDENT',
    studentId: '2316012',
    programme: 'B.Tech Information Technology',
    year: 1,
    departmentId: 'dept-cse',
    hostelBlock: 'Block D (Girls)',
    initials: 'SK',
  },
  {
    id: 'stu-ishaan',
    name: 'Ishaan Gupta',
    email: 'ishaan.gupta@gndec.ac.in',
    role: 'STUDENT',
    studentId: '2315330',
    programme: 'B.Tech Electrical Engineering',
    year: 3,
    departmentId: 'dept-ee',
    initials: 'IG',
  },
  {
    id: 'stu-fatima',
    name: 'Fatima Khan',
    email: 'fatima.khan@gndec.ac.in',
    role: 'STUDENT',
    studentId: '2314455',
    programme: 'B.Tech Civil Engineering',
    year: 4,
    initials: 'FK',
  },

  /* --------------------------------------------------- department officers */
  {
    id: 'off-cse',
    name: 'Prof. Gurpreet Singh',
    email: 'gurpreet.singh@gndec.ac.in',
    role: 'DEPARTMENT_OFFICER',
    officerBlock: 'CSE',
    title: 'Administrative Officer, CSE',
    initials: 'GS',
  },
  {
    id: 'off-applied-science',
    name: 'Dr. Anita Sharma',
    email: 'anita.sharma@gndec.ac.in',
    role: 'DEPARTMENT_OFFICER',
    officerBlock: 'APPLIED_SCIENCE',
    title: 'Administrative Officer, Applied Science',
    initials: 'AS',
  },
  {
    id: 'off-eeece',
    name: 'Prof. Manish Verma',
    email: 'manish.verma@gndec.ac.in',
    role: 'DEPARTMENT_OFFICER',
    officerBlock: 'EE_ECE',
    title: 'Administrative Officer, EE / ECE',
    initials: 'MV',
  },
  {
    id: 'off-me',
    name: 'Prof. Jaswinder Singh',
    email: 'jaswinder.singh@gndec.ac.in',
    role: 'DEPARTMENT_OFFICER',
    officerBlock: 'ME',
    title: 'Administrative Officer, Mechanical Engineering',
    initials: 'JS',
  },
  {
    id: 'off-ce',
    name: 'Dr. Sukhdeep Kaur',
    email: 'sukhdeep.kaur@gndec.ac.in',
    role: 'DEPARTMENT_OFFICER',
    officerBlock: 'CE',
    title: 'Administrative Officer, Civil Engineering',
    initials: 'SK',
  },
  {
    id: 'off-workshop',
    name: 'Er. Balwinder Singh',
    email: 'balwinder.singh@gndec.ac.in',
    role: 'DEPARTMENT_OFFICER',
    officerBlock: 'WORKSHOP',
    title: 'Administrative Officer, Workshop',
    initials: 'BS',
  },
  {
    id: 'off-hostel',
    name: 'Mrs. Simarjeet Kaur',
    email: 'simarjeet.kaur@gndec.ac.in',
    role: 'DEPARTMENT_OFFICER',
    officerBlock: 'HOSTEL',
    title: 'Administrative Officer, Hostel',
    initials: 'SJ',
  },

  /* ------------------------------------------------------------- teachers */
  {
    id: 'tch-harpreet',
    name: 'Dr. Harpreet Kaur',
    email: 'harpreet.kaur@gndec.ac.in',
    role: 'TEACHER',
    employeeId: 'T1001',
    designation: 'Associate Professor',
    department: 'Computer Science & Engineering',
    title: 'Associate Professor',
    phone: '+91 98xxx 55120',
    initials: 'HK',
  },

  /* ---------------------------------------------------------------- staff */
  {
    id: 'staff-neha',
    name: 'Neha Kapoor',
    email: 'neha.kapoor@gndec.ac.in',
    role: 'ADMINISTRATOR',
    departmentId: 'dept-hostel',
    title: 'Hostel Administration Officer',
    phone: '+91 98xxx 55012',
    initials: 'NK',
  },
  {
    id: 'staff-rahul',
    name: 'Dr. Rahul Mehta',
    email: 'rahul.mehta@gndec.ac.in',
    role: 'ADMINISTRATOR',
    departmentId: 'dept-grievance-cell',
    title: 'Head of the Grievance Cell',
    phone: '+91 98xxx 30188',
    initials: 'RM',
  },
  {
    id: 'staff-kavita',
    name: 'Dr. Kavita Menon',
    email: 'kavita.menon@gndec.ac.in',
    role: 'ADMINISTRATOR',
    departmentId: 'dept-grievance-cell',
    title: 'Presiding Officer, Internal Committee',
    initials: 'KM',
  },
  {
    id: 'staff-ananya',
    name: 'Ananya Rao',
    email: 'ananya.rao@gndec.ac.in',
    role: 'ADMINISTRATOR',
    departmentId: 'dept-grievance-cell',
    title: 'Registrar & Portal Administrator',
    initials: 'AR',
  },
  {
    id: 'staff-vikram',
    name: 'Prof. Vikram Iyer',
    email: 'vikram.iyer@gndec.ac.in',
    role: 'ADMINISTRATOR',
    departmentId: 'dept-cse',
    title: 'Associate Professor, Computer Science',
    initials: 'VI',
  },
  {
    id: 'staff-meera',
    name: 'Meera Joshi',
    email: 'meera.joshi@gndec.ac.in',
    role: 'ADMINISTRATOR',
    departmentId: 'dept-exam-cell',
    title: 'Assistant Controller of Examinations',
    initials: 'MJ',
  },
  {
    id: 'staff-arjun',
    name: 'Arjun Nair',
    email: 'arjun.nair@gndec.ac.in',
    role: 'ADMINISTRATOR',
    departmentId: 'dept-it',
    title: 'Network & Systems Officer',
    initials: 'AN',
  },
  {
    id: 'staff-suresh',
    name: 'Suresh Patel',
    email: 'suresh.patel@gndec.ac.in',
    role: 'ADMINISTRATOR',
    departmentId: 'dept-infrastructure',
    title: 'Estate Officer',
    initials: 'SP',
  },
  {
    id: 'staff-deepak',
    name: 'Deepak Bansal',
    email: 'deepak.bansal@gndec.ac.in',
    role: 'ADMINISTRATOR',
    departmentId: 'dept-finance',
    title: 'Accounts & Fees Officer',
    initials: 'DB',
  },
]

export const userById = new Map(users.map((user) => [user.id, user]))

export function userName(id?: string): string {
  if (!id) return 'Unknown'
  return userById.get(id)?.name ?? 'Unknown'
}

/** Falls back to a role label so timelines never render "undefined". */
export function actorLabel(id?: string, fallback = 'UniServe'): string {
  if (!id) return fallback
  const user = userById.get(id)
  if (!user) return fallback
  return user.name
}

export function usersByRole(role: Role): User[] {
  return users.filter((user) => user.role === role)
}

export const students = users.filter((user) => user.role === 'STUDENT')
export const staffMembers = users.filter((user) => user.role !== 'STUDENT')

/** The superior Grievance Officer, who receives a record of every complaint. */
export const GRIEVANCE_OFFICER_ID = 'staff-rahul'

/** The single department officer responsible for a block, if one exists. */
export function officerForBlock(block: BlockId | undefined): User | undefined {
  if (!block) return undefined
  return users.find((user) => user.role === 'DEPARTMENT_OFFICER' && user.officerBlock === block)
}

/** Officers a complaint can be assigned to. */
export const assignableOfficers = users.filter(
  (user) => user.role === 'ADMINISTRATOR' || user.role === 'DEPARTMENT_OFFICER',
)
