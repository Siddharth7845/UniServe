import {
  AlertCircle,
  AlertTriangle,
  Archive,
  BedDouble,
  Building2,
  Bus,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleEllipsis,
  EyeOff,
  FileSearch,
  FileText,
  Briefcase,
  GraduationCap,
  IndianRupee,
  Inbox,
  Laptop,
  Library,
  Minus,
  RotateCcw,
  Search,
  Settings2,
  Shield,
  ShieldAlert,
  Siren,
  User,
  UserCheck,
  Users,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

import type {
  BlockId,
  CategoryId,
  ComplaintStatus,
  Outcome,
  Priority,
  PrivacyMode,
  Role,
} from '@/types'

/**
 * Every status, priority and privacy mode carries an icon, a label and an
 * accessible description, so nothing in the UI relies on colour alone.
 */

export type Tone = 'neutral' | 'brand' | 'info' | 'success' | 'warning' | 'danger'

/** Badge class sets per tone: plain outlined tag; the tone is carried by a small dot. */
export const TONE_BADGE: Record<Tone, string> = {
  neutral: 'bg-surface text-ink-700 border-ink-200',
  brand: 'bg-surface text-ink-800 border-ink-300',
  info: 'bg-surface text-ink-700 border-ink-200',
  success: 'bg-surface text-ink-700 border-ink-200',
  warning: 'bg-surface text-ink-700 border-ink-200',
  danger: 'bg-surface text-danger-700 border-danger-200',
}

/** Solid dot / marker colour per tone, for timelines and indicators. */
export const TONE_DOT: Record<Tone, string> = {
  neutral: 'bg-ink-400',
  brand: 'bg-brand-600',
  info: 'bg-info-500',
  success: 'bg-success-600',
  warning: 'bg-warning-500',
  danger: 'bg-danger-600',
}

export const TONE_TEXT: Record<Tone, string> = {
  neutral: 'text-ink-600',
  brand: 'text-brand-700',
  info: 'text-info-700',
  success: 'text-success-700',
  warning: 'text-warning-700',
  danger: 'text-danger-700',
}

/* ---------------------------------------------------------------- Status */

export interface StatusMeta {
  label: string
  tone: Tone
  icon: LucideIcon
  /** Read by screen readers and shown in tooltips. */
  description: string
  /** Answers "what happens next?" for the student. */
  studentHint: string
  /** Position in the canonical lifecycle, for progress rendering. */
  step: number
  /** Terminal statuses no longer count as open work. */
  open: boolean
}

export const STATUS_META: Record<ComplaintStatus, StatusMeta> = {
  SUBMITTED: {
    label: 'Pending',
    tone: 'info',
    icon: Inbox,
    description: 'Received and waiting to be screened by the grievance cell.',
    studentHint: 'The grievance cell will screen your complaint and route it to the right team.',
    step: 1,
    open: true,
  },
  UNDER_REVIEW: {
    label: 'Under review',
    tone: 'info',
    icon: Search,
    description: 'Being screened to decide which department should handle it.',
    studentHint: 'We are checking the details and deciding who is best placed to help.',
    step: 2,
    open: true,
  },
  ASSIGNED: {
    label: 'Assigned',
    tone: 'brand',
    icon: UserCheck,
    description: 'Allocated to a department and an officer who will handle it.',
    studentHint: 'An officer now owns your complaint and will begin work on it.',
    step: 3,
    open: true,
  },
  INVESTIGATION: {
    label: 'Under investigation',
    tone: 'brand',
    icon: FileSearch,
    description: 'The handling team is gathering facts, records and statements.',
    studentHint: 'The team is gathering facts. You may be asked for more information.',
    step: 4,
    open: true,
  },
  ACTION_REQUIRED: {
    label: 'Action required',
    tone: 'warning',
    icon: AlertCircle,
    description: 'Waiting on information from you before work can continue.',
    studentHint: 'Please reply with the information requested so the team can continue.',
    step: 4,
    open: true,
  },
  RESOLVED: {
    label: 'Resolved',
    tone: 'success',
    icon: CheckCircle2,
    description: 'An outcome has been recorded and shared with the student.',
    studentHint: 'Review the outcome. You can accept it or ask for a further review.',
    step: 5,
    open: true,
  },
  REOPENED: {
    label: 'Reopened',
    tone: 'warning',
    icon: RotateCcw,
    description: 'Reopened after the student asked for a further review.',
    studentHint: 'Your request for a further review was accepted and work has resumed.',
    step: 4,
    open: true,
  },
  CLOSED: {
    label: 'Closed',
    tone: 'neutral',
    icon: Archive,
    description: 'Complete. No further action is planned.',
    studentHint: 'This complaint is complete. You can still read the full record any time.',
    step: 6,
    open: false,
  },
}

/**
 * Statuses a staff member may set by hand. `SUBMITTED` is omitted on purpose —
 * it is the system's own starting state and moving back to it would falsify
 * the record.
 */
/**
 * The states staff set by hand, in the order they appear in the dropdown.
 * Assigned, Action required, Resolved, Closed and Reopened are set by the
 * action that causes them (assigning, asking a question, recording an
 * outcome, closing, the complainant's appeal) rather than chosen from a list.
 */
export const COMPLAINT_STATUSES_STAFF: ComplaintStatus[] = ['SUBMITTED', 'UNDER_REVIEW', 'INVESTIGATION']

/**
 * Statuses the server accepts from the status control. Resolving needs a
 * recorded outcome, closing needs the Close action, and reopening is the
 * complainant's request.
 */
export const STAFF_SETTABLE_STATUSES: ComplaintStatus[] = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'ASSIGNED',
  'INVESTIGATION',
  'ACTION_REQUIRED',
]

/** The canonical lifecycle shown in the student status timeline. */
export const LIFECYCLE_STEPS: { key: string; label: string; statuses: ComplaintStatus[] }[] = [
  { key: 'submitted', label: 'Submitted', statuses: ['SUBMITTED'] },
  { key: 'screening', label: 'Screening completed', statuses: ['UNDER_REVIEW'] },
  { key: 'assigned', label: 'Assigned to department', statuses: ['ASSIGNED'] },
  {
    key: 'investigation',
    label: 'Investigation in progress',
    statuses: ['INVESTIGATION', 'ACTION_REQUIRED', 'REOPENED'],
  },
  { key: 'resolution', label: 'Resolution', statuses: ['RESOLVED'] },
  { key: 'closed', label: 'Closed', statuses: ['CLOSED'] },
]

/* -------------------------------------------------------------- Priority */

export interface PriorityMeta {
  label: string
  tone: Tone
  icon: LucideIcon
  description: string
  /** Sort weight, highest first. */
  weight: number
}

export const PRIORITY_META: Record<Priority, PriorityMeta> = {
  LOW: {
    label: 'Low',
    tone: 'neutral',
    icon: ChevronDown,
    description: 'Handled in the normal queue.',
    weight: 1,
  },
  MEDIUM: {
    label: 'Medium',
    tone: 'info',
    icon: Minus,
    description: 'Standard priority with a normal response deadline.',
    weight: 2,
  },
  HIGH: {
    label: 'High',
    tone: 'warning',
    icon: ChevronUp,
    description: 'Affects daily life or study. Shorter response deadline.',
    weight: 3,
  },
  CRITICAL: {
    label: 'Critical',
    tone: 'danger',
    icon: AlertTriangle,
    description: 'Safety, harassment or welfare risk. Handled immediately.',
    weight: 4,
  },
}

/* --------------------------------------------------------------- Privacy */

export interface PrivacyMeta {
  label: string
  shortLabel: string
  icon: LucideIcon
  /** Student-facing explanation on the privacy step. */
  description: string
  /** Tooltip text wherever the badge appears. */
  tooltip: string
  /** Reassuring, not alarming — privacy is a feature, not a warning. */
  tone: Tone
}

export const PRIVACY_META: Record<PrivacyMode, PrivacyMeta> = {
  NORMAL: {
    label: 'Normal',
    shortLabel: 'Normal',
    icon: User,
    description:
      'Your identity is visible to authorised staff handling this complaint.',
    tooltip: 'Student identity is visible to the authorised staff handling this complaint.',
    tone: 'neutral',
  },
  CONFIDENTIAL: {
    label: 'Confidential',
    shortLabel: 'Confidential',
    icon: Shield,
    description:
      'Your identity is protected from the person or department involved.',
    tooltip: 'Student identity is visible only to authorised grievance personnel.',
    tone: 'brand',
  },
  ANONYMOUS: {
    label: 'Anonymous',
    shortLabel: 'Anonymous',
    icon: EyeOff,
    description:
      'Your identity is not shown to anyone handling the complaint, including the Grievance Officer.',
    tooltip: 'Student identity is hidden from everyone handling the complaint, including the Grievance Officer.',
    tone: 'info',
  },
}

/* -------------------------------------------------------------- Category */

export interface CategoryMeta {
  id: CategoryId
  label: string
  icon: LucideIcon
  /** One line of help shown on the category chooser. */
  hint: string
  /** Department that normally handles this category. */
  defaultDepartmentId: string
  /** Categories that route straight to the grievance cell, never a department. */
  sensitive?: boolean
}

export const CATEGORY_META: Record<CategoryId, CategoryMeta> = {
  ACADEMIC: {
    id: 'ACADEMIC',
    label: 'Academics',
    icon: GraduationCap,
    hint: 'Teaching, syllabus, attendance, marks, timetable',
    defaultDepartmentId: 'dept-academics',
  },
  FACULTY: {
    id: 'FACULTY',
    label: 'Faculty / Staff',
    icon: Users,
    hint: 'Conduct or behaviour of teaching and non-teaching staff',
    defaultDepartmentId: 'dept-student-affairs',
  },
  EXAMINATION: {
    id: 'EXAMINATION',
    label: 'Examination',
    icon: FileText,
    hint: 'Exam schedule, results, revaluation, hall tickets',
    defaultDepartmentId: 'dept-exam-cell',
  },
  HOSTEL: {
    id: 'HOSTEL',
    label: 'Hostel',
    icon: BedDouble,
    hint: 'Rooms, water, electricity, mess, wardens',
    defaultDepartmentId: 'dept-hostel',
  },
  INFRASTRUCTURE: {
    id: 'INFRASTRUCTURE',
    label: 'Infrastructure',
    icon: Building2,
    hint: 'Classrooms, labs, washrooms, lifts, maintenance',
    defaultDepartmentId: 'dept-infrastructure',
  },
  TRANSPORT: {
    id: 'TRANSPORT',
    label: 'Transport',
    icon: Bus,
    hint: 'Bus routes, timings, driver conduct, passes',
    defaultDepartmentId: 'dept-transport',
  },
  FEES: {
    id: 'FEES',
    label: 'Fees / Finance',
    icon: IndianRupee,
    hint: 'Fee receipts, refunds, scholarships, late fees',
    defaultDepartmentId: 'dept-finance',
  },
  LIBRARY: {
    id: 'LIBRARY',
    label: 'Library',
    icon: Library,
    hint: 'Books, access hours, fines, reading rooms',
    defaultDepartmentId: 'dept-library',
  },
  IT: {
    id: 'IT',
    label: 'IT / Technical',
    icon: Laptop,
    hint: 'Wi-Fi, portal logins, labs, software, email',
    defaultDepartmentId: 'dept-it',
  },
  HARASSMENT: {
    id: 'HARASSMENT',
    label: 'Harassment / Bullying',
    icon: ShieldAlert,
    hint: 'Ragging, bullying, discrimination, misconduct',
    defaultDepartmentId: 'dept-grievance-cell',
    sensitive: true,
  },
  SAFETY: {
    id: 'SAFETY',
    label: 'Campus Safety',
    icon: Siren,
    hint: 'Security, lighting, unsafe areas, emergencies',
    defaultDepartmentId: 'dept-grievance-cell',
    sensitive: true,
  },
  OTHER: {
    id: 'OTHER',
    label: 'Something else',
    icon: CircleEllipsis,
    hint: 'Anything that does not fit the categories above',
    defaultDepartmentId: 'dept-grievance-cell',
  },
}

/** Stable display order for the category chooser. */
export const CATEGORY_ORDER: CategoryId[] = [
  'ACADEMIC',
  'FACULTY',
  'EXAMINATION',
  'HOSTEL',
  'INFRASTRUCTURE',
  'FEES',
  'TRANSPORT',
  'LIBRARY',
  'IT',
  'SAFETY',
  'HARASSMENT',
  'OTHER',
]

export interface BlockComplaintType {
  id: string
  label: string
  /** Routing category — drives priority and the default response clock. */
  category: CategoryId
}

export interface BlockMeta {
  id: BlockId
  label: string
  types: BlockComplaintType[]
}

const ACADEMIC_BLOCK_TYPES: BlockComplaintType[] = [
  { id: 'INFRASTRUCTURE', label: 'Infrastructure', category: 'INFRASTRUCTURE' },
  { id: 'ELECTRICAL', label: 'Electrical equipment', category: 'INFRASTRUCTURE' },
  { id: 'LAB_EQUIPMENT', label: 'Lab equipment', category: 'INFRASTRUCTURE' },
  { id: 'STAFF_FACULTY', label: 'Staff / Faculty', category: 'FACULTY' },
  { id: 'RAGGING_BULLYING', label: 'Ragging / Bullying', category: 'HARASSMENT' },
]

/**
 * Blocks a student can raise a complaint against, with the complaint types that
 * make sense for each. The stored `category` is derived from the type so staff
 * filters, priority and routing keep working.
 */
export const BLOCK_META: Record<BlockId, BlockMeta> = {
  CSE: { id: 'CSE', label: 'CSE', types: ACADEMIC_BLOCK_TYPES },
  APPLIED_SCIENCE: { id: 'APPLIED_SCIENCE', label: 'Applied Science', types: ACADEMIC_BLOCK_TYPES },
  EE_ECE: { id: 'EE_ECE', label: 'EE / ECE', types: ACADEMIC_BLOCK_TYPES },
  ME: { id: 'ME', label: 'ME', types: ACADEMIC_BLOCK_TYPES },
  CE: { id: 'CE', label: 'CE', types: ACADEMIC_BLOCK_TYPES },
  WORKSHOP: {
    id: 'WORKSHOP',
    label: 'Workshop',
    types: [
      { id: 'EQUIPMENT', label: 'Equipment', category: 'INFRASTRUCTURE' },
      { id: 'SAFETY_PRECAUTION', label: 'Safety precaution', category: 'SAFETY' },
      { id: 'STAFF_FACULTY', label: 'Staff / Faculty', category: 'FACULTY' },
      { id: 'RAGGING_BULLYING', label: 'Ragging / Bullying', category: 'HARASSMENT' },
    ],
  },
  HOSTEL: {
    id: 'HOSTEL',
    label: 'Hostel',
    types: [
      { id: 'ROOMS_INFRASTRUCTURE', label: 'Rooms / Infrastructure', category: 'HOSTEL' },
      { id: 'WATER_ELECTRICITY', label: 'Water / Electricity', category: 'HOSTEL' },
      { id: 'MESS_FOOD', label: 'Mess / Food', category: 'HOSTEL' },
      { id: 'WARDEN_STAFF', label: 'Warden / Staff', category: 'FACULTY' },
      { id: 'RAGGING_BULLYING', label: 'Ragging / Bullying', category: 'HARASSMENT' },
    ],
  },
}

/** Complaint types offered to teachers, whichever block they pick. */
export const TEACHER_COMPLAINT_TYPES: BlockComplaintType[] = [
  { id: 'LAB_EQUIPMENT', label: 'Lab equipment', category: 'INFRASTRUCTURE' },
  { id: 'TECHNICAL_SUPPORT', label: 'Technical support', category: 'IT' },
  { id: 'CLASSROOM_SUPPORT', label: 'Classroom support', category: 'INFRASTRUCTURE' },
]

/** The complaint types a given role may choose for a block. */
export function complaintTypesFor(block: BlockId, role: Role): BlockComplaintType[] {
  return role === 'TEACHER' ? TEACHER_COMPLAINT_TYPES : BLOCK_META[block].types
}

export function blockTypeOf(block: BlockId, typeId: string): BlockComplaintType | undefined {
  return (
    BLOCK_META[block].types.find((type) => type.id === typeId) ??
    TEACHER_COMPLAINT_TYPES.find((type) => type.id === typeId)
  )
}

/** Where the Unifound project lives. Change this (or set VITE_UNIFOUND_URL) to your deployed address. */
export const UNIFOUND_URL: string =
  (import.meta.env.VITE_UNIFOUND_URL as string | undefined) ?? 'http://localhost:5174'

/** Privacy choices offered to students when filing a complaint. */
export const STUDENT_PRIVACY_MODES: PrivacyMode[] = ['NORMAL', 'ANONYMOUS']

/* ------------------------------------------------------------------ Roles */

export interface RoleMeta {
  label: string
  icon: LucideIcon
  /** Where this role lands after signing in. */
  home: string
  description: string
  /** True for every role that uses the staff portal. */
  staff: boolean
}

export const ROLE_META: Record<Role, RoleMeta> = {
  STUDENT: {
    label: 'Student',
    icon: GraduationCap,
    home: '/student/complaints',
    description: 'Raises and tracks their own complaints.',
    staff: false,
  },
  TEACHER: {
    label: 'Teacher',
    icon: Briefcase,
    home: '/student/complaints',
    description: 'Raises and tracks their own complaints.',
    staff: false,
  },
  DEPARTMENT_OFFICER: {
    label: 'Department Officer',
    icon: Briefcase,
    home: '/staff/dashboard',
    description: 'Handles the complaints of one department only.',
    staff: true,
  },
  ADMINISTRATOR: {
    label: 'Grievance Officer',
    icon: Settings2,
    home: '/staff/dashboard',
    description: 'Sees every department, inspects progress and takes transferred complaints.',
    staff: true,
  },
}

/* ---------------------------------------------------------------- Outcome */

export interface OutcomeMeta {
  label: string
  tone: Tone
  /** Plain-language explanation. Deliberately non-accusatory. */
  description: string
  /** Extra confirmation required before this outcome can be recorded. */
  requiresJustification?: boolean
  requiresReviewer?: boolean
}

export const OUTCOME_META: Record<Outcome, OutcomeMeta> = {
  SUBSTANTIATED: {
    label: 'Valid / Substantiated',
    tone: 'success',
    description: 'The evidence supports the allegation.',
  },
  RESOLVED: {
    label: 'Resolved',
    tone: 'success',
    description: 'The underlying issue has been fixed or addressed.',
  },
  UNSUBSTANTIATED: {
    label: 'Unsubstantiated',
    tone: 'neutral',
    description:
      'There was insufficient evidence to confirm the allegation. It does not necessarily mean the complaint was false.',
  },
  INVALID: {
    label: 'Invalid',
    tone: 'neutral',
    description:
      'Outside the scope of this process, for example a matter already before another authority.',
  },
  DUPLICATE: {
    label: 'Duplicate',
    tone: 'neutral',
    description: 'The same matter is already being handled under another complaint.',
  },
  MALICIOUS: {
    label: 'Malicious / Fabricated',
    tone: 'danger',
    description:
      'Evidence shows the complaint was knowingly fabricated. This is a serious finding and requires senior review.',
    requiresJustification: true,
    requiresReviewer: true,
  },
}

/* -------------------------------------------------------- Shared strings */

export const APP_NAME = 'UniServe'
export const APP_TAGLINE = 'Your concern. Our responsibility.'
/** Official name and crest as published on gndec.ac.in. */
export const INSTITUTION = 'Guru Nanak Dev Engineering College, Ludhiana'
export const INSTITUTION_CREST = '/gndec-crest.webp'

/** Wording used in more than one place, kept consistent on purpose. */
export const COPY = {
  anonymousDisclaimer:
    'Anonymous complaints are still reviewed. Submitting anonymously does not guarantee that an allegation will be accepted as true. Complaints may be investigated using available evidence, records and witness information.',
  anonymousCommunication:
    'You may continue communicating with the investigation team through your complaint without revealing your identity.',
  accuracyDeclaration:
    'I confirm that the information provided is accurate to the best of my knowledge.',
  fabricationNotice:
    'Knowingly submitting fabricated or malicious complaints may be subject to institutional review. An allegation that cannot be substantiated is not automatically considered false.',
  unsubstantiatedExplainer:
    'Unsubstantiated means there was insufficient evidence to confirm the allegation. It does not necessarily mean the complaint was false.',
  privacyReassurance:
    'Your complaint information is only visible to authorised personnel.',
  evidenceOptional:
    'Evidence can help us understand what happened, but you can submit a complaint even if you do not have supporting documents.',
} as const

/* ------------------------------------------------------ reply templates */

export interface ReplyTemplate {
  id: string
  label: string
  /** `{reference}` is replaced with the complaint reference. */
  body: string
  /** Sends as an information request (moves the complaint to "action required"). */
  infoRequest?: boolean
}

/** Starting points for common replies. Officers edit them before sending. */
export const REPLY_TEMPLATES: ReplyTemplate[] = [
  {
    id: 'acknowledge',
    label: 'Acknowledge',
    body: 'Thank you for reporting this. We have received complaint {reference} and are looking into it. We will update you here as soon as we know more.',
  },
  {
    id: 'inspection',
    label: 'Inspection arranged',
    body: 'A member of staff will inspect the problem shortly. We will confirm here once the work has been done.',
  },
  {
    id: 'details',
    label: 'Ask for details',
    body: 'To help us act on this, could you tell us exactly where the problem is and when you first noticed it? A photo would also help, if you can take one safely.',
    infoRequest: true,
  },
  {
    id: 'forwarded',
    label: 'Passed to another office',
    body: 'This needs action from another office. We have passed it on and will keep following it up for you here.',
  },
  {
    id: 'done',
    label: 'Work completed',
    body: 'The work has been carried out. Please check and let us know here if the problem is still there.',
  },
]

/** The template body with the complaint's details filled in. */
export function fillTemplate(template: ReplyTemplate, reference: string): string {
  return template.body.replace(/\{reference\}/g, reference)
}
