/**
 * UniServe — domain model.
 *
 * These types mirror the shape a real REST API is expected to return, so that
 * swapping `src/services/*` from mock data to `fetch` calls requires no changes
 * in components.
 */

/* ------------------------------------------------------------------ Roles */

export const ROLES = ['STUDENT', 'TEACHER', 'DEPARTMENT_OFFICER', 'ADMINISTRATOR'] as const

export type Role = (typeof ROLES)[number]

/** Roles that use the staff/operations portal. */
/** Roles that use the operations portal. `ADMINISTRATOR` is the superior Grievance Officer. */
export type StaffRole = Extract<Role, 'ADMINISTRATOR' | 'DEPARTMENT_OFFICER'>

/* ------------------------------------------------------------- Complaints */

export const COMPLAINT_STATUSES = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'ASSIGNED',
  'INVESTIGATION',
  'ACTION_REQUIRED',
  'RESOLVED',
  'REOPENED',
  'CLOSED',
] as const

export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number]

export const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const
export type Priority = (typeof PRIORITIES)[number]

export const PRIVACY_MODES = ['NORMAL', 'CONFIDENTIAL', 'ANONYMOUS'] as const
export type PrivacyMode = (typeof PRIVACY_MODES)[number]

export const CATEGORY_IDS = [
  'ACADEMIC',
  'FACULTY',
  'EXAMINATION',
  'HOSTEL',
  'INFRASTRUCTURE',
  'TRANSPORT',
  'FEES',
  'LIBRARY',
  'IT',
  'HARASSMENT',
  'SAFETY',
  'OTHER',
] as const

export type CategoryId = (typeof CATEGORY_IDS)[number]

export const OUTCOMES = [
  'SUBSTANTIATED',
  'UNSUBSTANTIATED',
  'INVALID',
  'DUPLICATE',
  'MALICIOUS',
  'RESOLVED',
] as const

export type Outcome = (typeof OUTCOMES)[number]

export type TernaryAnswer = 'YES' | 'NO' | 'PREFER_NOT_TO_SAY'

/* ------------------------------------------------------------------ Users */

export interface User {
  id: string
  name: string
  email: string
  role: Role
  /** Department id for staff; academic department for students. */
  departmentId?: string
  /** University Roll Number. Doubles as the student's username. */
  studentId?: string
  programme?: string
  /** Course chosen at sign-up, e.g. "B.Tech" (see src/lib/programmes.ts). */
  course?: string
  /** B.Tech branch, M.Tech specialisation and so on, when the course has one. */
  branch?: string
  /** Class section, e.g. "A2". */
  section?: string
  /** Admission batch, e.g. "2023-2027". */
  batch?: string
  year?: number
  hostelBlock?: string
  phone?: string
  /** Staff job title shown in the UI, e.g. "Head of the Grievance Cell". */
  title?: string
  /** Department officers: the one block whose complaints they handle. */
  officerBlock?: BlockId
  /** Teacher accounts: college employee id, e.g. "T1001". */
  employeeId?: string
  /** Teacher accounts: designation, e.g. "Assistant Professor". */
  designation?: string
  /** Teacher accounts: department / block the teacher belongs to. */
  department?: string
  initials: string
  /** Set while the account still uses a shared starting password; the app asks for a new one first. */
  mustChangePassword?: boolean
}

export interface Department {
  id: string
  name: string
  shortName: string
  officerIds: string[]
  /** Hours the department is expected to take for a first response. */
  firstResponseSla: number
  /** Hours allowed for a resolution before the complaint reads as overdue. */
  resolutionSla: number
}

/* ------------------------------------------------------- Complaint pieces */

export interface Attachment {
  id: string
  filename: string
  mimeType: string
  /** Size in bytes. */
  size: number
  uploadedAt: string
  uploadedById: string
  /**
   * Where to open the file. With the real backend this is a signed link to
   * private storage, sent only to people allowed to see the complaint. In demo
   * mode it is a temporary in-browser URL (`URL.createObjectURL`) that is gone
   * after a reload. Absent on seeded demo records.
   */
  url?: string
}

export type TimelineEventType =
  | 'SUBMITTED'
  | 'SCREENED'
  | 'ASSIGNED'
  | 'REASSIGNED'
  | 'STATUS_CHANGED'
  | 'PRIORITY_CHANGED'
  | 'INFO_REQUESTED'
  | 'INFO_PROVIDED'
  | 'INVESTIGATION_STARTED'
  | 'NOTE_ADDED'
  | 'OUTCOME_RECORDED'
  | 'RESOLVED'
  | 'REOPENED'
  | 'TRANSFERRED'
  | 'CLOSED'

export interface TimelineEvent {
  id: string
  type: TimelineEventType
  /** Short human sentence, already written for a student audience. */
  label: string
  detail?: string
  at: string
  /** Undefined when the actor must stay hidden from the viewer. */
  actorId?: string
  /** Internal events are filtered out of the student-facing timeline. */
  internal?: boolean
}

/** A message in the student to staff conversation. Always student-visible. */
export interface Message {
  id: string
  authorId?: string
  /** Rendered when the author is deliberately not identified. */
  authorLabel?: string
  authorRole: Role
  body: string
  at: string
  attachments?: Attachment[]
  /** True when this message asks the student for more information. */
  isInfoRequest?: boolean
}

/** Staff-only note. Must never be rendered in the student portal. */
export interface InternalNote {
  id: string
  authorId: string
  body: string
  at: string
  /** Only visible to administrators. */
  restricted?: boolean
}

export interface InvestigationQuestion {
  id: string
  question: string
  askedAt: string
  answer?: string
  answeredAt?: string
}

export interface InvestigationAction {
  id: string
  action: string
  at: string
  byId: string
}

export interface InvestigationRecord {
  startedAt?: string
  leadInvestigatorId?: string
  /** Questions the investigation team put to the complainant. */
  questions: InvestigationQuestion[]
  /** Concrete steps already taken, newest last. */
  actionsTaken: InvestigationAction[]
  findings?: string
  outcome?: Outcome
  outcomeRecordedAt?: string
  outcomeRecordedById?: string
  outcomeJustification?: string
  /** Required when outcome is MALICIOUS. */
  reviewerConfirmedById?: string
}

/** A department officer handing a complaint up to the Grievance Officer. */
export interface ComplaintTransfer {
  at: string
  /** The officer who passed it up, or "system" for an automatic escalation. */
  byId: string
  reason: string
  /** True when a missed deadline moved it up automatically. */
  automatic?: boolean
}

export interface Appeal {
  requestedAt: string
  reason: string
  reviewedAt?: string
}

export interface Complaint {
  id: string
  reference: string
  title: string
  description: string
  category: CategoryId
  /** Block the complaint was raised against, when the student chose one. */
  block?: BlockId
  /** Block-specific complaint type label, e.g. “Lab equipment”. */
  typeLabel?: string
  status: ComplaintStatus
  priority: Priority
  privacy: PrivacyMode

  /** Author. Access is mediated by `services/complaints.ts`, never read raw. */
  studentId: string

  submittedAt: string
  updatedAt: string
  /** When the incident happened, not when it was reported. */
  incidentAt?: string
  location?: string
  involvedParties?: string
  hasHappenedBefore?: boolean
  witnesses?: TernaryAnswer

  assignedDepartmentId?: string
  assignedToId?: string
  /** Set when the department officer passed this complaint to the Grievance Officer. */
  transfer?: ComplaintTransfer
  dueAt?: string
  /** When the current deadline clock started: arrival, reassignment or reopening. */
  clockStartedAt?: string
  /** First thing staff did that the complainant can see, since the clock started. */
  firstRespondedAt?: string
  /** The first-response deadline when the clock started, kept for on-time reporting. */
  firstResponseDueAt?: string
  resolvedAt?: string
  closedAt?: string
  /** How many times the complainant has reopened it (at most 2). */
  reopenCount?: number
  /** Other people who said "this is my problem too". Stored only; views carry a count. */
  supporters?: string[]

  resolutionSummary?: string
  satisfactionRating?: 1 | 2 | 3 | 4 | 5
  appeal?: Appeal

  attachments: Attachment[]
  timeline: TimelineEvent[]
  messages: Message[]
  internalNotes: InternalNote[]
  investigation?: InvestigationRecord
}

/**
 * A complaint as exposed to a specific viewer. Identity fields are resolved,
 * or withheld, by the service layer according to privacy mode + viewer role.
 */
export interface ComplaintView extends Complaint {
  complainant: {
    /** Whether a student or a teacher submitted it. Never identifies the person. */
    role: Role
    /** "Aarav Sharma", "Confidential complainant" or "Anonymous complainant". */
    displayName: string
    /** Populated only when the viewer is permitted to see the identity. */
    identity?: Pick<
      User,
      | 'id'
      | 'name'
      | 'email'
      | 'studentId'
      | 'programme'
      | 'year'
      | 'initials'
      | 'phone'
      | 'course'
      | 'branch'
      | 'section'
      | 'batch'
      | 'employeeId'
      | 'designation'
      | 'department'
    >
    /** Explains why identity is withheld, so the UI can say so honestly. */
    withheldReason?: string
  }
  /** Derived: past its due date and not yet resolved or closed. */
  isOverdue: boolean
  /** How many other people reported the same problem ("me too"). */
  supporterCount?: number
}

/** A possible duplicate shown to someone filing a new complaint. Never identifies anyone. */
export interface SimilarComplaint {
  reference: string
  title: string
  typeLabel?: string
  status: ComplaintStatus
  submittedAt: string
  /** People affected: the original reporter plus everyone who said "me too". */
  reports: number
  /** Whether the person asking already said "me too" on it. */
  supported: boolean
}

/* ---------------------------------------------------------- Notifications */

export type NotificationKind =
  | 'ASSIGNED'
  | 'INFO_REQUESTED'
  | 'UPDATE'
  | 'RESOLVED'
  | 'REOPENED'
  | 'DUE_SOON'
  | 'STATUS_CHANGED'

export interface Notification {
  id: string
  kind: NotificationKind
  title: string
  body: string
  at: string
  read: boolean
  userId: string
  complaintId?: string
  complaintReference?: string
}

/* -------------------------------------------------------------- Audit log */

export interface AuditLogEntry {
  id: string
  at: string
  actorId: string
  actorRole: Role
  action: string
  /** e.g. "complaint", "user", "setting". */
  entity: string
  entityRef: string
  summary: string
  /** Flags entries that touched protected identity data. */
  sensitive?: boolean
  ip?: string
}

/* -------------------------------------------------------------- Analytics */

export interface AnalyticsSummary {
  totalComplaints: number
  openComplaints: number
  resolutionRate: number
  avgResolutionHours: number
  overduePercentage: number
  satisfaction: number
  resolvedThisWeek: number
  dueToday: number
  overdueCount: number
  highPriorityCount: number
}

export interface SeriesPoint {
  label: string
  value: number
}

export interface TimeSeriesPoint {
  label: string
  submitted: number
  resolved: number
}

export interface StatusSlice {
  label: string
  value: number
  status: ComplaintStatus
}

export interface AnalyticsBundle {
  summary: AnalyticsSummary
  byCategory: SeriesPoint[]
  overTime: TimeSeriesPoint[]
  byDepartment: SeriesPoint[]
  resolutionTimeByDepartment: SeriesPoint[]
  statusDistribution: StatusSlice[]
}

/* ------------------------------------------------------------ Draft input */

/** Everything the multi-step submission form collects. */
/** Campus blocks a complaint can be raised against. */
export const BLOCK_IDS = ['CSE', 'APPLIED_SCIENCE', 'EE_ECE', 'ME', 'CE', 'WORKSHOP', 'HOSTEL'] as const
export type BlockId = (typeof BLOCK_IDS)[number]

export interface ComplaintDraft {
  /** Chosen block. Optional so older callers keep compiling. */
  block?: BlockId | null
  /** Block-specific complaint type id (see BLOCK_META). */
  complaintType?: string | null
  /** Routing category, derived from the chosen complaint type. */
  category: CategoryId | null
  title: string
  description: string
  incidentAt: string
  location: string
  involvedParties: string
  hasHappenedBefore: boolean | null
  witnesses: TernaryAnswer | null
  privacy: PrivacyMode | null
  attachments: Attachment[]
  confirmed: boolean
}

/* ------------------------------------------------------------- API shapes */

export interface ComplaintFilters {
  query?: string
  status?: ComplaintStatus | 'ALL'
  category?: CategoryId | 'ALL'
  priority?: Priority | 'ALL'
  /** ISO date lower bound. */
  from?: string
  departmentId?: string
  assignedToId?: string
  /** Department (block) the complaint belongs to. */
  block?: BlockId | 'ALL'
  /** Only complaints a department officer has passed to the Grievance Officer. */
  transferred?: boolean
}

/** A labelled count, used by the analytics charts. */
export interface AnalyticsCount {
  key: string
  label: string
  count: number
}

/** The numbers behind the Grievance Officer's analytics page. */
export interface ComplaintAnalytics {
  total: number
  open: number
  /** Resolved or closed. */
  resolved: number
  overdue: number
  transferred: number
  /** Percentage of all complaints that are resolved or closed, 0–100. */
  resolutionRate: number
  avgResolutionHours: number
  /** Most frequent complaint types, highest first. */
  topIssues: AnalyticsCount[]
  /** Every department, busiest first. */
  byDepartment: AnalyticsCount[]
  /** Every status that has at least one complaint, in lifecycle order. */
  byStatus: AnalyticsCount[]
  bySubmitter: { students: number; teachers: number }
  /** The last seven days, oldest first. */
  perDay: { key: string; label: string; count: number }[]
  /** Response times, on-time rates, satisfaction and repeat problems. */
  insights: ComplaintInsights
  /** Set when the figures cover one month (the monthly report). */
  period?: { month: string; label: string }
}

export interface DepartmentPerformance {
  key: string
  label: string
  total: number
  open: number
  overdue: number
  /** % of judged complaints whose first response met its deadline; null when none can be judged. */
  firstResponseOnTimeRate: number | null
  /** % of resolved complaints resolved by their deadline. */
  resolvedOnTimeRate: number | null
  medianFirstResponseHours: number | null
  averageRating: number | null
  ratings: number
}

/** The same issue in the same block, reported again and again. */
export interface Hotspot {
  key: string
  blockLabel: string
  issue: string
  /** Complaints plus "me too"s. */
  reports: number
  complaints: number
  open: number
  latestAt: string
  references: string[]
}

export interface SatisfactionPoint {
  key: string
  label: string
  average: number | null
  count: number
}

export interface ComplaintInsights {
  firstResponse: { medianHours: number | null; onTimeRate: number | null; measured: number }
  resolution: { onTimeRate: number | null; measured: number }
  autoEscalated: number
  reopened: number
  satisfaction: { average: number | null; count: number; byMonth: SatisfactionPoint[] }
  departments: DepartmentPerformance[]
  hotspots: Hotspot[]
}

/** One line of the Grievance Officer's department-by-department progress view. */
export interface DepartmentOverviewRow {
  block: BlockId
  officerName?: string
  total: number
  open: number
  overdue: number
  resolved: number
  transferred: number
}

export interface Paginated<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}
