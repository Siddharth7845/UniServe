import {
  BLOCK_META,
  CATEGORY_META,
  STAFF_SETTABLE_STATUSES,
  STATUS_META,
  blockTypeOf,
} from '@/lib/constants'
import { isOverdue as pastDue } from '@/lib/dates'
import { markFirstResponse, reopenEligibility, startClock } from '@/lib/deadlines'
import { computeInsights, monthPeriod } from '@/lib/insights'
import { findSimilar, isOpenForMeToo } from '@/lib/similarity'
import {
  canAccessDepartment,
  canActOnComplaint,
  canConfirmMaliciousFinding,
  canTransferComplaint,
  canViewAnalytics,
  hasOversight,
  isDepartmentOfficer,
  canSeeIdentity,
  canSeeInternalNotes,
  canSeeRestrictedNotes,
  identityWithheldReason,
  isComplainant,
} from '@/lib/permissions'
import { departmentById } from '@/data/departments'
import { GRIEVANCE_OFFICER_ID, officerForBlock, userById } from '@/data/users'
import { ApiError, clone, notifyStoreChange, request } from '@/services/client'
import { db, findComplaint, newId, nextReference } from '@/services/store'
import { BLOCK_IDS, COMPLAINT_STATUSES } from '@/types'
import type {
  AnalyticsCount,
  BlockId,
  CategoryId,
  SimilarComplaint,
  Attachment,
  Complaint,
  ComplaintDraft,
  ComplaintFilters,
  ComplaintAnalytics,
  ComplaintView,
  DepartmentOverviewRow,
  InternalNote,
  Message,
  Outcome,
  Paginated,
  Priority,
  ComplaintStatus,
  TimelineEvent,
  TimelineEventType,
  User,
} from '@/types'

/**
 * The only module allowed to turn a stored `Complaint` into something a viewer
 * can see. Every privacy decision lives in `toView`, so no page can leak an
 * identity or an internal note by forgetting a check.
 */

/* ---------------------------------------------------------------- reading */

function isOverdueNow(complaint: Complaint): boolean {
  if (!complaint.dueAt) return false
  if (complaint.status === 'CLOSED' || complaint.status === 'RESOLVED') return false
  return pastDue(complaint.dueAt)
}

function toView(complaint: Complaint, viewer: User): ComplaintView {
  const owned = complaint.studentId === viewer.id
  const student = userById.get(complaint.studentId)
  const canSee = canSeeIdentity(viewer.role, complaint.privacy)

  let displayName: string
  if (isComplainant(viewer.role)) {
    displayName = 'You'
  } else if (canSee && student) {
    displayName = student.name
  } else if (complaint.privacy === 'ANONYMOUS') {
    displayName = 'Anonymous complainant'
  } else {
    displayName = 'Confidential complainant'
  }

  /* Students never receive internal notes; staff below the oversight tier
     never receive restricted ones. */
  let internalNotes: InternalNote[] = []
  if (canSeeInternalNotes(viewer.role)) {
    internalNotes = complaint.internalNotes.filter(
      (note) => !note.restricted || canSeeRestrictedNotes(viewer.role),
    )
  }

  /* Internal timeline entries are staff-only. */
  const timeline = complaint.timeline.filter(
    (event) => !event.internal || canSeeInternalNotes(viewer.role),
  )

  /* An anonymous complainant's own messages are labelled, never attributed. */
  const messages = complaint.messages.map((message) => {
    if (complaint.privacy !== 'ANONYMOUS' || !isComplainant(message.authorRole)) return message
    return {
      ...message,
      authorId: undefined,
      authorLabel: owned ? 'You (anonymous)' : 'Anonymous complainant',
    }
  })

  const { supporters, ...stored } = clone(complaint)

  return {
    ...stored,
    timeline,
    messages,
    internalNotes,
    isOverdue: isOverdueNow(complaint),
    supporterCount: supporters?.length || undefined,
    complainant: {
      role: student?.role ?? 'STUDENT',
      displayName,
      identity:
        canSee && student
          ? {
              id: student.id,
              name: student.name,
              email: student.email,
              studentId: student.studentId,
              programme: student.programme,
              year: student.year,
              initials: student.initials,
              phone: student.phone,
              course: student.course,
              branch: student.branch,
              section: student.section,
              batch: student.batch,
              employeeId: student.employeeId,
              designation: student.designation,
              department: student.department,
            }
          : undefined,
      withheldReason: identityWithheldReason(viewer.role, complaint.privacy),
    },
  }
}

function assertCanRead(complaint: Complaint, viewer: User): void {
  if (isComplainant(viewer.role) && complaint.studentId !== viewer.id) {
    throw new ApiError('You do not have access to this complaint.', 403)
  }
  /* A department officer only ever sees their own department's complaints. */
  if (isDepartmentOfficer(viewer.role) && !canAccessDepartment(viewer, complaint.block)) {
    throw new ApiError('This complaint belongs to another department.', 403)
  }
}

/** Complaints a viewer is entitled to see at all, before any filtering. */
function visibleTo(viewer: User): Complaint[] {
  if (isComplainant(viewer.role)) {
    return db.complaints.filter((complaint) => complaint.studentId === viewer.id)
  }
  if (isDepartmentOfficer(viewer.role)) {
    return db.complaints.filter((complaint) => canAccessDepartment(viewer, complaint.block))
  }
  /* The Grievance Officer receives a record of every complaint. */
  return db.complaints
}

function matchesFilters(complaint: Complaint, filters: ComplaintFilters): boolean {
  const {
    query,
    status,
    category,
    priority,
    from,
    departmentId,
    assignedToId,
    block,
    transferred,
  } = filters

  if (status && status !== 'ALL' && complaint.status !== status) return false
  if (category && category !== 'ALL' && complaint.category !== category) return false
  if (priority && priority !== 'ALL' && complaint.priority !== priority) return false
  if (departmentId && complaint.assignedDepartmentId !== departmentId) return false
  if (block && block !== 'ALL' && complaint.block !== block) return false
  if (transferred && !complaint.transfer) return false
  if (assignedToId && complaint.assignedToId !== assignedToId) return false
  if (from && complaint.submittedAt < from) return false

  if (query) {
    const needle = query.trim().toLowerCase()
    const haystack = [
      complaint.reference,
      complaint.title,
      complaint.description,
      complaint.location ?? '',
      CATEGORY_META[complaint.category].label,
    ]
      .join(' ')
      .toLowerCase()
    if (!haystack.includes(needle)) return false
  }

  return true
}

export interface ListParams extends ComplaintFilters {
  page?: number
  pageSize?: number
  sort?: 'recent' | 'priority' | 'due'
}

export async function listComplaints(
  viewer: User,
  params: ListParams = {},
): Promise<Paginated<ComplaintView>> {
  return request(
    () => {
      const { page = 1, pageSize = 10, sort = 'recent', ...filters } = params
      const matched = visibleTo(viewer).filter((complaint) => matchesFilters(complaint, filters))

      const sorted = [...matched].sort((a, b) => {
        if (sort === 'priority') {
          const weight = (complaint: Complaint) =>
            ({ CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1 })[complaint.priority]
          const diff = weight(b) - weight(a)
          if (diff !== 0) return diff
        }
        if (sort === 'due') {
          /* Resolved and closed complaints owe nothing, so they sort last. */
          const due = (complaint: Complaint) =>
            complaint.dueAt && complaint.status !== 'RESOLVED' && complaint.status !== 'CLOSED'
              ? new Date(complaint.dueAt).getTime()
              : Number.MAX_SAFE_INTEGER
          const diff = due(a) - due(b)
          if (diff !== 0) return diff
        }
        return b.updatedAt.localeCompare(a.updatedAt)
      })

      const total = sorted.length
      const totalPages = Math.max(1, Math.ceil(total / pageSize))
      const safePage = Math.min(Math.max(1, page), totalPages)
      const start = (safePage - 1) * pageSize

      return {
        items: sorted.slice(start, start + pageSize).map((complaint) => toView(complaint, viewer)),
        total,
        page: safePage,
        pageSize,
        totalPages,
      }
    },
    { scope: 'complaints' },
  )
}

export async function getComplaint(viewer: User, idOrReference: string): Promise<ComplaintView> {
  return request(
    () => {
      const complaint = findComplaint(idOrReference)
      if (!complaint) throw new ApiError('Complaint not found.', 404)
      assertCanRead(complaint, viewer)
      const view = toView(complaint, viewer)
      /* Opening a confidential complainant's identity is always recorded. */
      if (complaint.privacy === 'CONFIDENTIAL' && view.complainant.identity) {
        audit(
          viewer,
          'identity.viewed',
          complaint,
          'Opened a confidential complainant’s identity.',
          true,
        )
      }
      return view
    },
    { scope: 'complaint' },
  )
}

/* ------------------------------------------------------------- statistics */

export interface StudentStats {
  total: number
  underReview: number
  inProgress: number
  resolved: number
  needsYourInput: number
}

export async function getStudentStats(viewer: User): Promise<StudentStats> {
  return request(() => {
    const own = visibleTo(viewer)
    return {
      total: own.length,
      underReview: own.filter((c) => c.status === 'SUBMITTED' || c.status === 'UNDER_REVIEW')
        .length,
      /* ACTION_REQUIRED counts as in progress: the complaint is live, it is
         simply blocked on the student. Leaving it out made the tiles fail to
         sum to the total. The "waiting on you" banner surfaces it separately. */
      inProgress: own.filter((c) =>
        (
          ['ASSIGNED', 'INVESTIGATION', 'ACTION_REQUIRED', 'REOPENED'] as ComplaintStatus[]
        ).includes(c.status),
      ).length,
      resolved: own.filter((c) => c.status === 'RESOLVED' || c.status === 'CLOSED').length,
      needsYourInput: own.filter((c) => c.status === 'ACTION_REQUIRED').length,
    }
  })
}

export interface StaffStats {
  open: number
  dueToday: number
  overdue: number
  highPriority: number
  resolvedThisWeek: number
  avgResolutionHours: number
  unassigned: number
  myAssignments: number
}

export async function getStaffStats(viewer: User): Promise<StaffStats> {
  return request(() => {
    const scoped = visibleTo(viewer)
    const now = new Date()
    const endOfDay = new Date(now)
    endOfDay.setHours(23, 59, 59, 999)
    const weekAgo = new Date(now.getTime() - 7 * 24 * 3_600_000)

    const resolvedDurations = scoped
      .filter((c) => c.resolvedAt)
      .map(
        (c) =>
          (new Date(c.resolvedAt as string).getTime() - new Date(c.submittedAt).getTime()) /
          3_600_000,
      )

    return {
      open: scoped.filter((c) => STATUS_META[c.status].open).length,
      dueToday: scoped.filter(
        (c) =>
          c.dueAt !== undefined &&
          STATUS_META[c.status].open &&
          new Date(c.dueAt) >= now &&
          new Date(c.dueAt) <= endOfDay,
      ).length,
      overdue: scoped.filter((c) => isOverdueNow(c)).length,
      highPriority: scoped.filter(
        (c) => STATUS_META[c.status].open && (c.priority === 'HIGH' || c.priority === 'CRITICAL'),
      ).length,
      resolvedThisWeek: scoped.filter(
        (c) => c.resolvedAt !== undefined && new Date(c.resolvedAt) >= weekAgo,
      ).length,
      avgResolutionHours:
        resolvedDurations.length === 0
          ? 0
          : resolvedDurations.reduce((sum, hours) => sum + hours, 0) / resolvedDurations.length,
      unassigned: scoped.filter((c) => !c.assignedDepartmentId && !c.assignedToId).length,
      myAssignments: scoped.filter(
        (c) => c.assignedToId === viewer.id && STATUS_META[c.status].open,
      ).length,
    }
  })
}

/* --------------------------------------------------------------- writing */

function touch(complaint: Complaint): void {
  complaint.updatedAt = new Date().toISOString()
}

function pushTimeline(
  complaint: Complaint,
  type: TimelineEventType,
  label: string,
  options: { detail?: string; actorId?: string; internal?: boolean } = {},
): void {
  const event: TimelineEvent = {
    id: newId('tl'),
    type,
    label,
    at: new Date().toISOString(),
    ...options,
  }
  complaint.timeline.push(event)
}

function audit(
  actor: User,
  action: string,
  complaint: Complaint,
  summary: string,
  sensitive = false,
): void {
  db.auditLogs.unshift({
    id: newId('aud'),
    at: new Date().toISOString(),
    actorId: actor.id,
    actorRole: actor.role,
    action,
    entity: 'complaint',
    entityRef: complaint.reference,
    summary,
    sensitive,
    ip: '10.12.0.1',
  })
}

function notify(
  userId: string,
  complaint: Complaint,
  kind: import('@/types').NotificationKind,
  title: string,
  body: string,
): void {
  db.notifications.unshift({
    id: newId('ntf'),
    kind,
    title,
    body,
    at: new Date().toISOString(),
    read: false,
    userId,
    complaintId: complaint.id,
    complaintReference: complaint.reference,
  })
}

/** Everyone who should hear about a change on this complaint. */
function staffWatchers(complaint: Complaint): string[] {
  const ids = new Set<string>()
  if (complaint.assignedToId) ids.add(complaint.assignedToId)
  const officer = officerForBlock(complaint.block)
  if (officer) ids.add(officer.id)
  ids.add(GRIEVANCE_OFFICER_ID)
  return [...ids]
}

export async function createComplaint(
  draft: ComplaintDraft,
  student: User,
): Promise<ComplaintView> {
  return request(
    () => {
      if (!draft.category || !draft.privacy) {
        throw new ApiError('The complaint is missing a category or a privacy choice.', 400)
      }

      const meta = CATEGORY_META[draft.category]
      const priority: Priority = meta.sensitive
        ? 'CRITICAL'
        : draft.hasHappenedBefore
          ? 'HIGH'
          : 'MEDIUM'

      const nowIso = new Date().toISOString()
      const complaint: Complaint = {
        id: newId('cmp'),
        reference: nextReference(),
        title: draft.title.trim(),
        description: draft.description.trim(),
        category: draft.category,
        block: draft.block ?? undefined,
        typeLabel:
          draft.block && draft.complaintType
            ? blockTypeOf(draft.block, draft.complaintType)?.label
            : undefined,
        /* Routed straight to the department officer for the chosen block. */
        assignedToId: officerForBlock(draft.block ?? undefined)?.id,
        status: 'SUBMITTED',
        priority,
        privacy: draft.privacy,
        studentId: student.id,
        submittedAt: nowIso,
        updatedAt: nowIso,
        incidentAt: draft.incidentAt || undefined,
        location: draft.location.trim() || undefined,
        involvedParties: draft.involvedParties.trim() || undefined,
        hasHappenedBefore: draft.hasHappenedBefore ?? undefined,
        witnesses: draft.witnesses ?? undefined,
        attachments: draft.attachments,
        timeline: [],
        messages: [],
        internalNotes: [],
      }

      startClock(complaint)

      pushTimeline(complaint, 'SUBMITTED', 'Complaint submitted', {
        detail: draft.block
          ? `Sent to the ${BLOCK_META[draft.block].label} department officer for screening.`
          : 'Received by the Grievance Cell and queued for screening.',
        actorId: student.id,
      })

      db.complaints.unshift(complaint)

      audit(student, 'complaint.created', complaint, `Submitted a ${meta.label} complaint.`)
      const deptOfficer = officerForBlock(draft.block ?? undefined)
      if (deptOfficer) {
        notify(
          deptOfficer.id,
          complaint,
          'ASSIGNED',
          'A new complaint needs screening',
          `${complaint.reference} — ${complaint.title}`,
        )
      }
      /* The Grievance Officer receives a record of every complaint. */
      notify(
        GRIEVANCE_OFFICER_ID,
        complaint,
        'UPDATE',
        draft.block
          ? `New complaint in ${BLOCK_META[draft.block].label}`
          : 'A new complaint needs screening',
        `${complaint.reference} — ${complaint.title}`,
      )

      notifyStoreChange()
      return toView(complaint, student)
    },
    { latency: [500, 900] },
  )
}

function mutate(
  viewer: User,
  idOrReference: string,
  apply: (complaint: Complaint) => void,
): Promise<ComplaintView> {
  return request(() => {
    const complaint = findComplaint(idOrReference)
    if (!complaint) throw new ApiError('Complaint not found.', 404)
    assertCanRead(complaint, viewer)
    if (isDepartmentOfficer(viewer.role) && !canActOnComplaint(viewer, complaint)) {
      throw new ApiError(
        'This complaint was transferred to the Grievance Officer, who handles it from here.',
        403,
      )
    }
    apply(complaint)
    touch(complaint)
    notifyStoreChange()
    return toView(complaint, viewer)
  })
}

/** A reply in the student-visible conversation. */
export async function addMessage(
  viewer: User,
  idOrReference: string,
  body: string,
  options: { isInfoRequest?: boolean; attachments?: Attachment[] } = {},
): Promise<ComplaintView> {
  return mutate(viewer, idOrReference, (complaint) => {
    const message: Message = {
      id: newId('msg'),
      authorId: viewer.id,
      authorRole: viewer.role,
      body: body.trim(),
      at: new Date().toISOString(),
      isInfoRequest: options.isInfoRequest,
      attachments:
        options.attachments && options.attachments.length > 0 ? options.attachments : undefined,
    }
    complaint.messages.push(message)

    if (isComplainant(viewer.role)) {
      pushTimeline(complaint, 'INFO_PROVIDED', 'You replied to the investigation team', {
        actorId: viewer.id,
      })
      /* A student reply clears the "waiting on you" state. */
      if (complaint.status === 'ACTION_REQUIRED') {
        complaint.status = 'INVESTIGATION'
        pushTimeline(complaint, 'STATUS_CHANGED', 'Investigation resumed', {
          detail: 'Your reply was received, so the team has resumed work.',
        })
      }
      staffWatchers(complaint).forEach((id) => {
        notify(
          id,
          complaint,
          'UPDATE',
          'Student replied on a complaint you handle',
          `${complaint.reference} — a new reply is waiting for you.`,
        )
      })
    } else {
      markFirstResponse(complaint)
      pushTimeline(
        complaint,
        options.isInfoRequest ? 'INFO_REQUESTED' : 'STATUS_CHANGED',
        options.isInfoRequest ? 'Additional information requested' : 'Update shared with student',
        { actorId: viewer.id },
      )
      if (options.isInfoRequest) complaint.status = 'ACTION_REQUIRED'
      notify(
        complaint.studentId,
        complaint,
        options.isInfoRequest ? 'INFO_REQUESTED' : 'UPDATE',
        options.isInfoRequest
          ? 'The investigation team requested more information'
          : 'A new update has been added to your complaint',
        `${complaint.reference} — ${complaint.title}`,
      )
    }

    audit(
      viewer,
      options.isInfoRequest ? 'complaint.info.requested' : 'complaint.message.sent',
      complaint,
      options.isInfoRequest
        ? 'Requested additional information from the student.'
        : 'Posted a message in the complaint conversation.',
    )
  })
}

export async function addInternalNote(
  viewer: User,
  idOrReference: string,
  body: string,
  restricted = false,
): Promise<ComplaintView> {
  return mutate(viewer, idOrReference, (complaint) => {
    complaint.internalNotes.push({
      id: newId('note'),
      authorId: viewer.id,
      body: body.trim(),
      at: new Date().toISOString(),
      restricted,
    })
    pushTimeline(complaint, 'NOTE_ADDED', 'Internal note added', {
      actorId: viewer.id,
      internal: true,
    })
    audit(
      viewer,
      'complaint.note.added',
      complaint,
      restricted ? 'Added a restricted internal note.' : 'Added an internal note.',
    )
  })
}

export async function assignComplaint(
  viewer: User,
  idOrReference: string,
  departmentId: string,
  officerId?: string,
): Promise<ComplaintView> {
  return mutate(viewer, idOrReference, (complaint) => {
    const reassigning = Boolean(complaint.assignedDepartmentId)
    const department = departmentById.get(departmentId)
    complaint.assignedDepartmentId = departmentId
    complaint.assignedToId = officerId
    complaint.status = 'ASSIGNED'
    startClock(complaint)

    const officerName = officerId ? userById.get(officerId)?.name : undefined
    pushTimeline(
      complaint,
      reassigning ? 'REASSIGNED' : 'ASSIGNED',
      `${reassigning ? 'Reassigned' : 'Assigned'} to ${department?.name ?? 'a department'}`,
      {
        detail: officerName ? `${officerName} is handling this complaint.` : undefined,
        actorId: viewer.id,
      },
    )
    audit(
      viewer,
      'complaint.assigned',
      complaint,
      `Assigned to ${department?.name ?? departmentId}${officerName ? ` (${officerName})` : ''}.`,
    )
    notify(
      complaint.studentId,
      complaint,
      'ASSIGNED',
      'Your complaint has been assigned',
      `Your complaint ${complaint.reference} has been assigned to the ${department?.name ?? 'handling department'}.`,
    )
    if (officerId) {
      notify(
        officerId,
        complaint,
        'ASSIGNED',
        'A complaint was assigned to you',
        `${complaint.reference} was assigned to you by ${viewer.name}.`,
      )
    }
  })
}

export async function changeStatus(
  viewer: User,
  idOrReference: string,
  status: ComplaintStatus,
  detail?: string,
): Promise<ComplaintView> {
  if (!STAFF_SETTABLE_STATUSES.includes(status)) {
    return Promise.reject(
      new ApiError(
        'Record an outcome to resolve a complaint, then close it from the Close action.',
        400,
      ),
    )
  }
  return mutate(viewer, idOrReference, (complaint) => {
    if (complaint.status === 'RESOLVED' || complaint.status === 'CLOSED') {
      throw new ApiError(
        'This complaint already has an outcome. It reopens only if the complainant asks for a review.',
        409,
      )
    }
    const previous = STATUS_META[complaint.status].label
    complaint.status = status
    if (status !== 'SUBMITTED') markFirstResponse(complaint)
    if (status === 'INVESTIGATION' && !complaint.investigation) {
      complaint.investigation = {
        startedAt: new Date().toISOString(),
        leadInvestigatorId: viewer.id,
        questions: [],
        actionsTaken: [],
      }
    }
    pushTimeline(complaint, 'STATUS_CHANGED', `Status changed to ${STATUS_META[status].label}`, {
      detail,
      actorId: viewer.id,
    })
    audit(
      viewer,
      'complaint.status.changed',
      complaint,
      `Status changed from ${previous} to ${STATUS_META[status].label}.`,
    )
    notify(
      complaint.studentId,
      complaint,
      'STATUS_CHANGED',
      'Your complaint status changed',
      `${complaint.reference} is now ${STATUS_META[status].label.toLowerCase()}.`,
    )
  })
}

export async function changePriority(
  viewer: User,
  idOrReference: string,
  priority: Priority,
  reason?: string,
): Promise<ComplaintView> {
  return mutate(viewer, idOrReference, (complaint) => {
    const previous = complaint.priority
    complaint.priority = priority
    pushTimeline(complaint, 'PRIORITY_CHANGED', `Priority set to ${priority.toLowerCase()}`, {
      detail: reason,
      actorId: viewer.id,
    })
    audit(
      viewer,
      'complaint.priority.changed',
      complaint,
      `Priority changed from ${previous} to ${priority}.`,
    )
  })
}

export async function recordOutcome(
  viewer: User,
  idOrReference: string,
  outcome: Outcome,
  options: {
    findings: string
    justification?: string
    reviewerId?: string
    resolutionSummary?: string
  },
): Promise<ComplaintView> {
  return mutate(viewer, idOrReference, (complaint) => {
    if (complaint.status === 'CLOSED') throw new ApiError('This complaint is already closed.', 409)
    if (outcome === 'MALICIOUS') {
      /* Same rule as the server: a written reason and a different, senior reviewer. */
      if (!options.justification?.trim()) {
        throw new ApiError('A malicious finding needs a written justification.', 400)
      }
      const reviewer = options.reviewerId ? userById.get(options.reviewerId) : undefined
      if (!reviewer || !canConfirmMaliciousFinding(reviewer.role) || reviewer.id === viewer.id) {
        throw new ApiError(
          'A malicious finding must be confirmed by a different senior reviewer.',
          400,
        )
      }
    }
    complaint.investigation = {
      ...(complaint.investigation ?? { questions: [], actionsTaken: [] }),
      leadInvestigatorId: complaint.investigation?.leadInvestigatorId ?? viewer.id,
      findings: options.findings,
      outcome,
      outcomeRecordedAt: new Date().toISOString(),
      outcomeRecordedById: viewer.id,
      outcomeJustification: options.justification,
      reviewerConfirmedById: options.reviewerId,
    }

    pushTimeline(complaint, 'OUTCOME_RECORDED', `Outcome recorded: ${outcome.toLowerCase()}`, {
      detail: options.findings,
      actorId: viewer.id,
    })

    if (outcome === 'SUBSTANTIATED' || outcome === 'RESOLVED') {
      complaint.status = 'RESOLVED'
      complaint.resolvedAt = new Date().toISOString()
      complaint.resolutionSummary = options.resolutionSummary ?? options.findings
      pushTimeline(complaint, 'RESOLVED', 'Marked as resolved', {
        detail: 'Awaiting your confirmation that the issue is fixed.',
        actorId: viewer.id,
      })
      notify(
        complaint.studentId,
        complaint,
        'RESOLVED',
        'Your complaint has been marked as resolved',
        `${complaint.reference} — please confirm whether this is resolved for you.`,
      )
    } else {
      complaint.status = 'RESOLVED'
      complaint.resolvedAt = new Date().toISOString()
      complaint.resolutionSummary = options.findings
      notify(
        complaint.studentId,
        complaint,
        'RESOLVED',
        'An outcome has been recorded on your complaint',
        `${complaint.reference} — the investigation team has shared its findings.`,
      )
    }

    const where = complaint.block ? ` in ${BLOCK_META[complaint.block].label}` : ''
    ;(complaint.supporters ?? []).forEach((supporterId) => {
      db.notifications.unshift({
        id: newId('ntf'),
        kind: 'RESOLVED',
        title: 'A problem you reported has an outcome',
        body: `“${complaint.title}”${where}, which you also reported, has been marked as resolved. If it is still happening, please submit a new complaint.`,
        at: new Date().toISOString(),
        read: false,
        userId: supporterId,
      })
    })

    audit(
      viewer,
      'complaint.outcome.recorded',
      complaint,
      `Recorded outcome: ${outcome}.${options.justification ? ` ${options.justification}` : ''}`,
      outcome === 'MALICIOUS',
    )
  })
}

export async function closeComplaint(
  viewer: User,
  idOrReference: string,
  note?: string,
): Promise<ComplaintView> {
  return mutate(viewer, idOrReference, (complaint) => {
    if (complaint.status === 'CLOSED') throw new ApiError('This complaint is already closed.', 409)
    /* The complainant must always be told what was decided before the record is closed. */
    if (
      complaint.status !== 'RESOLVED' ||
      !complaint.investigation?.outcome ||
      !complaint.resolutionSummary
    ) {
      throw new ApiError(
        'Record an outcome first, so the complainant is told what was decided, then close it.',
        409,
      )
    }
    complaint.status = 'CLOSED'
    complaint.closedAt = new Date().toISOString()
    pushTimeline(complaint, 'CLOSED', 'Complaint closed', {
      detail: note,
      actorId: viewer.id,
    })
    audit(viewer, 'complaint.closed', complaint, note ?? 'Complaint closed.')
    notify(
      complaint.studentId,
      complaint,
      'UPDATE',
      'Your complaint has been closed',
      `${complaint.reference} — the outcome stands. You can still ask for a further review from the complaint page if it is not resolved for you.`,
    )
  })
}

/* --------------------------------------------------- student-side actions */

/** The student accepts the outcome. */
export async function confirmResolution(
  viewer: User,
  idOrReference: string,
  rating?: 1 | 2 | 3 | 4 | 5,
): Promise<ComplaintView> {
  return mutate(viewer, idOrReference, (complaint) => {
    complaint.status = 'CLOSED'
    complaint.closedAt = new Date().toISOString()
    complaint.satisfactionRating = rating
    pushTimeline(complaint, 'CLOSED', 'Complaint closed', {
      detail: 'You confirmed that this issue is resolved.',
      actorId: viewer.id,
    })
    audit(viewer, 'complaint.closed', complaint, 'Student confirmed the resolution.')
    staffWatchers(complaint).forEach((id) => {
      notify(
        id,
        complaint,
        'UPDATE',
        'Student confirmed a resolution',
        `${complaint.reference} was closed by the complainant.`,
      )
    })
  })
}

/** The student asks for a further review — the appeal / reopen flow. */
export async function requestReview(
  viewer: User,
  idOrReference: string,
  reason: string,
): Promise<ComplaintView> {
  return mutate(viewer, idOrReference, (complaint) => {
    if (!isComplainant(viewer.role) || complaint.studentId !== viewer.id) {
      throw new ApiError('Only the person who submitted this complaint can do that.', 403)
    }
    const eligibility = reopenEligibility(complaint)
    if (!eligibility.allowed) throw new ApiError(eligibility.reason, 409)

    const nowIso = new Date().toISOString()
    const handler = complaint.assignedToId
    complaint.appeal = { requestedAt: nowIso, reason }
    complaint.reopenCount = (complaint.reopenCount ?? 0) + 1
    complaint.status = 'REOPENED'
    complaint.resolvedAt = undefined
    complaint.closedAt = undefined
    /* A second look comes from the Grievance Officer, not the person who resolved it. */
    complaint.assignedToId = GRIEVANCE_OFFICER_ID
    startClock(complaint)

    complaint.messages.push({
      id: newId('msg'),
      authorId: complaint.privacy === 'ANONYMOUS' ? undefined : viewer.id,
      authorLabel: complaint.privacy === 'ANONYMOUS' ? 'You (anonymous)' : undefined,
      authorRole: viewer.role,
      body: reason,
      at: nowIso,
    })

    pushTimeline(complaint, 'REOPENED', 'Further review requested', {
      detail:
        'You told us this is not resolved, so the complaint has been reopened and passed to the Grievance Officer for a second look.',
      actorId: viewer.id,
    })
    audit(
      viewer,
      'complaint.reopened',
      complaint,
      `Student requested a further review (${complaint.reopenCount} of 2).`,
    )
    new Set(
      [...staffWatchers(complaint), handler].filter((id): id is string => Boolean(id)),
    ).forEach((id) => {
      notify(
        id,
        complaint,
        'REOPENED',
        'A resolved complaint was reopened',
        `${complaint.reference} — the student says the outcome did not hold. It is now with the Grievance Officer.`,
      )
    })
  })
}

/** Answer a question the investigation team put to the complainant. */
export async function answerQuestion(
  viewer: User,
  idOrReference: string,
  questionId: string,
  answer: string,
): Promise<ComplaintView> {
  return mutate(viewer, idOrReference, (complaint) => {
    const question = complaint.investigation?.questions.find((entry) => entry.id === questionId)
    if (!question) throw new ApiError('That question is no longer open.', 404)
    question.answer = answer
    question.answeredAt = new Date().toISOString()
    pushTimeline(complaint, 'INFO_PROVIDED', 'You answered a question from the team', {
      actorId: viewer.id,
    })
  })
}

/** Log an investigation action taken by staff. */
export async function addInvestigationAction(
  viewer: User,
  idOrReference: string,
  action: string,
): Promise<ComplaintView> {
  return mutate(viewer, idOrReference, (complaint) => {
    complaint.investigation = complaint.investigation ?? {
      startedAt: new Date().toISOString(),
      leadInvestigatorId: viewer.id,
      questions: [],
      actionsTaken: [],
    }
    complaint.investigation.actionsTaken.push({
      id: newId('act'),
      action,
      at: new Date().toISOString(),
      byId: viewer.id,
    })
    audit(viewer, 'complaint.investigation.action', complaint, action)
  })
}

/** Ask the complainant a question from the investigation panel. */
export async function askQuestion(
  viewer: User,
  idOrReference: string,
  question: string,
): Promise<ComplaintView> {
  return mutate(viewer, idOrReference, (complaint) => {
    complaint.investigation = complaint.investigation ?? {
      startedAt: new Date().toISOString(),
      leadInvestigatorId: viewer.id,
      questions: [],
      actionsTaken: [],
    }
    complaint.investigation.questions.push({
      id: newId('q'),
      question,
      askedAt: new Date().toISOString(),
    })
    complaint.messages.push({
      id: newId('msg'),
      authorId: viewer.id,
      authorRole: viewer.role,
      body: question,
      at: new Date().toISOString(),
      isInfoRequest: true,
    })
    complaint.status = 'ACTION_REQUIRED'
    markFirstResponse(complaint)
    pushTimeline(complaint, 'INFO_REQUESTED', 'Additional information requested', {
      actorId: viewer.id,
    })
    notify(
      complaint.studentId,
      complaint,
      'INFO_REQUESTED',
      'The investigation team requested more information',
      `${complaint.reference} — ${question.slice(0, 90)}`,
    )
    audit(viewer, 'complaint.info.requested', complaint, 'Asked the complainant a question.')
  })
}

/* ------------------------------------------- transfer to the superior officer */

/**
 * A department officer hands a complaint up to the Grievance Officer. The
 * complaint stays visible (read-only) to the department so they can follow its
 * progress, and the complainant is told it has been escalated.
 */
export async function transferToGrievanceOfficer(
  viewer: User,
  idOrReference: string,
  reason: string,
): Promise<ComplaintView> {
  return mutate(viewer, idOrReference, (complaint) => {
    if (!canTransferComplaint(viewer, complaint)) {
      throw new ApiError('Only the department officer can transfer this complaint.', 403)
    }
    const trimmed = reason.trim()
    if (trimmed.length < 10) {
      throw new ApiError('Please give a reason of at least 10 characters.', 400)
    }

    complaint.transfer = {
      at: new Date().toISOString(),
      byId: viewer.id,
      reason: trimmed,
    }
    complaint.assignedToId = GRIEVANCE_OFFICER_ID

    pushTimeline(complaint, 'TRANSFERRED', 'Escalated to the Grievance Officer', {
      detail: 'The department officer has passed this complaint to the Grievance Officer.',
      actorId: viewer.id,
    })
    audit(
      viewer,
      'complaint.transferred',
      complaint,
      `Transferred to the Grievance Officer. Reason: ${trimmed}`,
    )

    const department = complaint.block ? BLOCK_META[complaint.block].label : 'a department'
    notify(
      GRIEVANCE_OFFICER_ID,
      complaint,
      'ASSIGNED',
      'A complaint was transferred to you',
      `${complaint.reference} from ${department}: ${trimmed}`,
    )
    notify(
      complaint.studentId,
      complaint,
      'UPDATE',
      'Your complaint was escalated',
      `${complaint.reference} is now with the Grievance Officer for further review.`,
    )
  })
}

/* --------------------------------------------------- progress by department */

/** Department-by-department progress, for the Grievance Officer only. */
export async function getDepartmentOverview(viewer: User): Promise<DepartmentOverviewRow[]> {
  return request(() => {
    if (!hasOversight(viewer.role)) {
      throw new ApiError('Only the Grievance Officer can view every department.', 403)
    }

    return BLOCK_IDS.map((block) => {
      const own = db.complaints.filter((complaint) => complaint.block === block)
      return {
        block,
        officerName: officerForBlock(block)?.name,
        total: own.length,
        open: own.filter((complaint) => STATUS_META[complaint.status].open).length,
        overdue: own.filter((complaint) => isOverdueNow(complaint)).length,
        resolved: own.filter(
          (complaint) => complaint.status === 'RESOLVED' || complaint.status === 'CLOSED',
        ).length,
        transferred: own.filter((complaint) => complaint.transfer).length,
      }
    })
  })
}

/* ------------------------------------------------------------- analytics */

function countBy(values: { key: string; label: string }[]): AnalyticsCount[] {
  const counts = new Map<string, AnalyticsCount>()
  values.forEach(({ key, label }) => {
    const existing = counts.get(key)
    if (existing) existing.count += 1
    else counts.set(key, { key, label, count: 1 })
  })
  /* Highest first; ties fall back to the label so the order is stable. */
  return [...counts.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
}

/**
 * Plain counts across every department, for the Grievance Officer's analytics
 * page. Nothing here identifies a complainant, so it is safe to show in full.
 */
export async function getAnalytics(
  viewer: User,
  options: { month?: string } = {},
): Promise<ComplaintAnalytics> {
  return request(() => {
    if (!canViewAnalytics(viewer.role)) {
      throw new ApiError('Analytics are available to the Grievance Officer only.', 403)
    }

    const period = options.month ? monthPeriod(options.month) : null
    if (options.month && !period) throw new ApiError('Month must look like 2026-11.', 400)
    /* A monthly report counts the complaints submitted that month. */
    const all = period
      ? db.complaints.filter((complaint) => {
          const submitted = new Date(complaint.submittedAt)
          return submitted >= period.start && submitted < period.end
        })
      : db.complaints
    const insights = computeInsights(db.complaints, {
      blocks: BLOCK_IDS.map((id) => ({ id, label: BLOCK_META[id].label })),
      categoryLabel: (category) => CATEGORY_META[category as CategoryId]?.label ?? category,
      openStatuses: COMPLAINT_STATUSES.filter((status) => STATUS_META[status].open),
      period: period ? { start: period.start, end: period.end } : undefined,
    })
    const resolved = all.filter(
      (complaint) => complaint.status === 'RESOLVED' || complaint.status === 'CLOSED',
    )
    const durations = all
      .filter((complaint) => complaint.resolvedAt)
      .map(
        (complaint) =>
          (new Date(complaint.resolvedAt as string).getTime() -
            new Date(complaint.submittedAt).getTime()) /
          3_600_000,
      )

    /* "Most frequent complaints": the specific type when there is one, the
       broad category otherwise. */
    const topIssues = countBy(
      all.map((complaint) => {
        const label = complaint.typeLabel ?? CATEGORY_META[complaint.category].label
        return { key: label.toLowerCase(), label }
      }),
    ).slice(0, 5)

    const departmentCounts = new Map<string, number>()
    all.forEach((complaint) => {
      if (complaint.block) {
        departmentCounts.set(complaint.block, (departmentCounts.get(complaint.block) ?? 0) + 1)
      }
    })
    const byDepartment: AnalyticsCount[] = BLOCK_IDS.map((block) => ({
      key: block,
      label: BLOCK_META[block].label,
      count: departmentCounts.get(block) ?? 0,
    })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))

    const byStatus: AnalyticsCount[] = COMPLAINT_STATUSES.map((status) => ({
      key: status,
      label: STATUS_META[status].label,
      count: all.filter((complaint) => complaint.status === status).length,
    })).filter((entry) => entry.count > 0)

    const students = all.filter(
      (complaint) => (userById.get(complaint.studentId)?.role ?? 'STUDENT') === 'STUDENT',
    ).length

    const perDay = Array.from({ length: 7 }, (_, index) => {
      const day = new Date()
      day.setHours(0, 0, 0, 0)
      day.setDate(day.getDate() - (6 - index))
      const next = new Date(day)
      next.setDate(next.getDate() + 1)
      return {
        key: day.toISOString(),
        label: day.toLocaleDateString('en-IN', {
          weekday: 'short',
          day: 'numeric',
        }),
        count: all.filter((complaint) => {
          const submitted = new Date(complaint.submittedAt)
          return submitted >= day && submitted < next
        }).length,
      }
    })

    return {
      total: all.length,
      open: all.filter((complaint) => STATUS_META[complaint.status].open).length,
      resolved: resolved.length,
      overdue: all.filter((complaint) => isOverdueNow(complaint)).length,
      transferred: all.filter((complaint) => complaint.transfer).length,
      resolutionRate: all.length === 0 ? 0 : Math.round((resolved.length / all.length) * 100),
      avgResolutionHours:
        durations.length === 0
          ? 0
          : durations.reduce((sum, hours) => sum + hours, 0) / durations.length,
      topIssues,
      byDepartment,
      byStatus,
      bySubmitter: { students, teachers: all.length - students },
      perDay,
      insights,
      period: period && options.month ? { month: options.month, label: period.label } : undefined,
    }
  })
}

/* --------------------------------------------------------------- "me too" */

export async function similarComplaints(
  viewer: User,
  query: { block: BlockId; typeLabel?: string; title: string },
): Promise<SimilarComplaint[]> {
  return request(
    () => {
      if (!isComplainant(viewer.role)) {
        throw new ApiError('Only students and teachers file complaints.', 403)
      }
      return findSimilar(db.complaints, { ...query, viewerId: viewer.id }).map(({ complaint }) => ({
        reference: complaint.reference,
        title: complaint.title,
        typeLabel: complaint.typeLabel,
        status: complaint.status,
        submittedAt: complaint.submittedAt,
        reports: 1 + (complaint.supporters?.length ?? 0),
        supported: (complaint.supporters ?? []).includes(viewer.id),
      }))
    },
    { latency: [150, 300] },
  )
}

export async function supportComplaint(
  viewer: User,
  reference: string,
): Promise<{ reference: string; reports: number }> {
  return request(() => {
    if (!isComplainant(viewer.role))
      throw new ApiError('Only students and teachers can do that.', 403)
    const complaint = db.complaints.find((candidate) => candidate.reference === reference)
    if (!complaint || complaint.studentId === viewer.id || !isOpenForMeToo(complaint)) {
      throw new ApiError(
        'That complaint is not open for others to join. Please submit your own.',
        404,
      )
    }
    const supporters = complaint.supporters ?? []
    if (!supporters.includes(viewer.id)) {
      complaint.supporters = [...supporters, viewer.id]
      const reports = complaint.supporters.length + 1
      pushTimeline(complaint, 'NOTE_ADDED', 'Another person reported the same problem', {
        detail: `${reports} people are now affected.`,
        internal: true,
      })
      audit(
        viewer,
        'complaint.supported',
        complaint,
        `Another person reported the same problem (${reports} affected).`,
      )
      notify(
        complaint.assignedToId ?? officerForBlock(complaint.block)?.id ?? GRIEVANCE_OFFICER_ID,
        complaint,
        'UPDATE',
        'Another person reported the same problem',
        `${complaint.reference} — ${reports} people are now affected.`,
      )
      touch(complaint)
      notifyStoreChange()
    }
    return {
      reference: complaint.reference,
      reports: (complaint.supporters?.length ?? 0) + 1,
    }
  })
}
