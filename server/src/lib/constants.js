// Generated from the frontend's constants so both sides agree. Edit with care.

export const ROLES = ['STUDENT', 'TEACHER', 'DEPARTMENT_OFFICER', 'ADMINISTRATOR']

export const BLOCK_IDS = ['CSE', 'APPLIED_SCIENCE', 'EE_ECE', 'ME', 'CE', 'WORKSHOP', 'HOSTEL']

export const BLOCK_LABELS = {
  CSE: 'CSE',
  APPLIED_SCIENCE: 'Applied Science',
  EE_ECE: 'EE / ECE',
  ME: 'ME',
  CE: 'CE',
  WORKSHOP: 'Workshop',
  HOSTEL: 'Hostel',
}

export const PRIVACY_MODES = ['NORMAL', 'CONFIDENTIAL', 'ANONYMOUS']
export const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']
export const OUTCOMES = ['SUBSTANTIATED', 'RESOLVED', 'UNSUBSTANTIATED', 'INVALID', 'DUPLICATE', 'MALICIOUS']

/** label + whether the status counts as "open". */
export const STATUS = {
  "SUBMITTED": {
    "label": "Pending",
    "open": true
  },
  "UNDER_REVIEW": {
    "label": "Under review",
    "open": true
  },
  "ASSIGNED": {
    "label": "Assigned",
    "open": true
  },
  "INVESTIGATION": {
    "label": "Under investigation",
    "open": true
  },
  "ACTION_REQUIRED": {
    "label": "Action required",
    "open": true
  },
  "RESOLVED": {
    "label": "Resolved",
    "open": true
  },
  "REOPENED": {
    "label": "Reopened",
    "open": true
  },
  "CLOSED": {
    "label": "Closed",
    "open": false
  }
}

/** label + whether the category is sensitive (critical priority, 12h clock). */
export const CATEGORIES = {
  "ACADEMIC": {
    "label": "Academics",
    "sensitive": false
  },
  "FACULTY": {
    "label": "Faculty / Staff",
    "sensitive": false
  },
  "EXAMINATION": {
    "label": "Examination",
    "sensitive": false
  },
  "HOSTEL": {
    "label": "Hostel",
    "sensitive": false
  },
  "INFRASTRUCTURE": {
    "label": "Infrastructure",
    "sensitive": false
  },
  "TRANSPORT": {
    "label": "Transport",
    "sensitive": false
  },
  "FEES": {
    "label": "Fees / Finance",
    "sensitive": false
  },
  "LIBRARY": {
    "label": "Library",
    "sensitive": false
  },
  "IT": {
    "label": "IT / Technical",
    "sensitive": false
  },
  "HARASSMENT": {
    "label": "Harassment / Bullying",
    "sensitive": true
  },
  "SAFETY": {
    "label": "Campus Safety",
    "sensitive": true
  },
  "OTHER": {
    "label": "Something else",
    "sensitive": false
  }
}

/** Departments a complaint can be assigned to, with first-response and resolution windows in hours. */
export const DEPARTMENTS = [
  {
    "id": "dept-grievance-cell",
    "name": "Grievance Cell",
    "firstResponseSla": 12,
    "resolutionSla": 72
  },
  {
    "id": "dept-hostel",
    "name": "Hostel Administration",
    "firstResponseSla": 24,
    "resolutionSla": 72
  },
  {
    "id": "dept-exam-cell",
    "name": "Examination Cell",
    "firstResponseSla": 48,
    "resolutionSla": 120
  },
  {
    "id": "dept-it",
    "name": "IT Services",
    "firstResponseSla": 12,
    "resolutionSla": 48
  },
  {
    "id": "dept-infrastructure",
    "name": "Estate & Maintenance",
    "firstResponseSla": 24,
    "resolutionSla": 96
  },
  {
    "id": "dept-academics",
    "name": "Academic Affairs",
    "firstResponseSla": 48,
    "resolutionSla": 120
  },
  {
    "id": "dept-student-affairs",
    "name": "Student Affairs",
    "firstResponseSla": 24,
    "resolutionSla": 96
  },
  {
    "id": "dept-finance",
    "name": "Finance Office",
    "firstResponseSla": 48,
    "resolutionSla": 120
  },
  {
    "id": "dept-library",
    "name": "Central Library",
    "firstResponseSla": 48,
    "resolutionSla": 96
  },
  {
    "id": "dept-transport",
    "name": "Transport Office",
    "firstResponseSla": 24,
    "resolutionSla": 72
  },
  {
    "id": "dept-cse",
    "name": "Computer Science & Engineering",
    "firstResponseSla": 48,
    "resolutionSla": 120
  },
  {
    "id": "dept-ece",
    "name": "Electronics & Communication Engineering",
    "firstResponseSla": 48,
    "resolutionSla": 120
  },
  {
    "id": "dept-me",
    "name": "Mechanical Engineering",
    "firstResponseSla": 48,
    "resolutionSla": 120
  },
  {
    "id": "dept-ee",
    "name": "Electrical Engineering",
    "firstResponseSla": 48,
    "resolutionSla": 120
  },
  {
    "id": "dept-cse-block",
    "name": "CSE Block",
    "firstResponseSla": 24,
    "resolutionSla": 96
  },
  {
    "id": "dept-mba-block",
    "name": "MBA Block",
    "firstResponseSla": 24,
    "resolutionSla": 96
  },
  {
    "id": "dept-applied-science-block",
    "name": "Applied Science Block",
    "firstResponseSla": 24,
    "resolutionSla": 96
  },
  {
    "id": "dept-workshop",
    "name": "Workshop",
    "firstResponseSla": 24,
    "resolutionSla": 96
  },
  {
    "id": "dept-campus",
    "name": "Campus",
    "firstResponseSla": 24,
    "resolutionSla": 96
  },
  {
    "id": "dept-hostel-area",
    "name": "Hostel",
    "firstResponseSla": 24,
    "resolutionSla": 72
  }
]

export const departmentById = new Map(DEPARTMENTS.map((department) => [department.id, department]))
