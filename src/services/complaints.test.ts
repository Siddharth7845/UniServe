import { beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { auditLogs as fixtureAuditLogs } from '@/data/__fixtures__/auditLogs'
import { complaints as fixtureComplaints } from '@/data/__fixtures__/complaints'
import { notifications as fixtureNotifications } from '@/data/__fixtures__/notifications'
import { userById } from '@/data/users'
import { hoursUntil } from '@/lib/dates'
import { ApiError } from '@/services/client'
import {
  addInternalNote,
  addMessage,
  askQuestion,
  assignComplaint,
  changeStatus,
  closeComplaint,
  confirmResolution,
  createComplaint,
  getAnalytics,
  getComplaint,
  getDepartmentOverview,
  getStudentStats,
  listComplaints,
  recordOutcome,
  requestReview,
  similarComplaints,
  supportComplaint,
  transferToGrievanceOfficer,
} from '@/services/complaints'
import { db } from '@/services/store'
import type { ComplaintDraft, User } from '@/types'

/* The shipped app starts with an empty database, so the suite loads the
   sample records itself. `isolate: true` gives every test file its own module
   registry, so this runs once here and behaves exactly as the old
   seeded-at-import-time database did. */
db.complaints = structuredClone(fixtureComplaints)
db.notifications = structuredClone(fixtureNotifications)
db.auditLogs = structuredClone(fixtureAuditLogs)
db.nextReferenceNumber = 154

/* Seeded actors. Using the real directory keeps the tests honest about the
   role each account actually holds. */
const aarav = userById.get('stu-aarav') as User
const priya = userById.get('stu-priya') as User
const simran = userById.get('stu-simran') as User
const neha = userById.get('staff-neha') as User // administrator, hostel
const rahul = userById.get('staff-rahul') as User // administrator, grievance cell
const ananya = userById.get('staff-ananya') as User // administrator

/** The reference journey: confidential hostel complaint owned by Aarav. */
const CONFIDENTIAL = 'CMP-2026-00142'
/** Critical anonymous anti-ragging complaint owned by Simran. */
const ANONYMOUS = 'CMP-2026-00150'

function draft(overrides: Partial<ComplaintDraft> = {}): ComplaintDraft {
  return {
    category: 'HOSTEL',
    title: 'No hot water in Block C for a week',
    description:
      'The geysers on the second floor of Block C have not worked for the past week, so nobody on the floor can shower before morning classes.',
    incidentAt: new Date(Date.now() - 3 * 86_400_000).toISOString(),
    location: 'Hostel Block C, second floor',
    involvedParties: '',
    hasHappenedBefore: false,
    witnesses: 'YES',
    privacy: 'NORMAL',
    attachments: [],
    confirmed: true,
    ...overrides,
  }
}

/**
 * Builds a complaint by going through the public API, so a test never depends
 * on a particular seeded record existing.
 */
async function freshComplaint(student: User, overrides: Partial<ComplaintDraft> = {}) {
  const created = await createComplaint(draft(overrides), student)
  return created.reference
}

describe('reading a complaint respects ownership', () => {
  it('lets a student open their own complaint', async () => {
    const view = await getComplaint(aarav, CONFIDENTIAL)
    expect(view.reference).toBe(CONFIDENTIAL)
    expect(view.complainant.displayName).toBe('You')
  })

  it('refuses another student with 403, not an empty page', async () => {
    await expect(getComplaint(priya, CONFIDENTIAL)).rejects.toBeInstanceOf(ApiError)
    await expect(getComplaint(priya, CONFIDENTIAL)).rejects.toMatchObject({ status: 403 })
  })

  it('scopes a student list to their own complaints only', async () => {
    const page = await listComplaints(aarav, { pageSize: 100 })
    expect(page.items.length).toBeGreaterThan(0)
    page.items.forEach((complaint) => {
      expect(complaint.studentId).toBe(aarav.id)
    })
  })
})

describe('privacy is enforced when the view is built', () => {
  it('reveals a confidential identity to the oversight tier', async () => {
    const asRahul = await getComplaint(rahul, CONFIDENTIAL)
    expect(asRahul.complainant.identity?.name).toBe('Aarav Sharma')
    expect(asRahul.complainant.identity?.studentId).toBe('2315179')
  })

  it('never reveals an anonymous identity, including to the administrator', async () => {
    for (const viewer of [neha, rahul, ananya]) {
      const view = await getComplaint(viewer, ANONYMOUS)
      expect(view.complainant.identity).toBeUndefined()
      expect(view.complainant.displayName).toBe('Anonymous complainant')
    }
  })

  it('does not leak the author id through an anonymous complainant’s messages', async () => {
    const view = await getComplaint(rahul, ANONYMOUS)
    const fromStudent = view.messages.filter((message) => message.authorRole === 'STUDENT')
    expect(fromStudent.length).toBeGreaterThan(0)
    fromStudent.forEach((message) => {
      expect(message.authorId).toBeUndefined()
    })
  })

  it('strips internal notes for the student entirely', async () => {
    /* The stored record has notes; the student view must not. */
    const stored = db.complaints.find((c) => c.reference === CONFIDENTIAL)
    expect(stored?.internalNotes.length).toBeGreaterThan(0)

    const asStudent = await getComplaint(aarav, CONFIDENTIAL)
    expect(asStudent.internalNotes).toHaveLength(0)
  })

  it('keeps internal timeline events out of the student timeline', async () => {
    const asStudent = await getComplaint(aarav, CONFIDENTIAL)
    const asStaff = await getComplaint(rahul, CONFIDENTIAL)

    expect(asStudent.timeline.some((event) => event.internal)).toBe(false)
    expect(asStaff.timeline.some((event) => event.internal)).toBe(true)
  })
})

describe('submitting a complaint', () => {
  it('rejects a draft with no category or privacy choice', async () => {
    await expect(createComplaint(draft({ category: null }), aarav)).rejects.toMatchObject({
      status: 400,
    })
    await expect(createComplaint(draft({ privacy: null }), aarav)).rejects.toMatchObject({
      status: 400,
    })
  })

  it('assigns a reference, a deadline and a submitted timeline entry', async () => {
    const created = await createComplaint(draft(), aarav)

    expect(created.reference).toMatch(/^CMP-\d{4}-\d{5}$/)
    expect(created.status).toBe('SUBMITTED')
    expect(created.studentId).toBe(aarav.id)
    expect(created.timeline).toHaveLength(1)
    expect(created.timeline[0].type).toBe('SUBMITTED')
    /* A normal complaint gets the 48-hour first-response window. */
    expect(hoursUntil(created.dueAt)).toBeGreaterThan(46)
    expect(hoursUntil(created.dueAt)).toBeLessThanOrEqual(48)
  })

  it('derives priority instead of asking the student', async () => {
    const routine = await createComplaint(draft({ hasHappenedBefore: false }), aarav)
    expect(routine.priority).toBe('MEDIUM')

    const recurring = await createComplaint(draft({ hasHappenedBefore: true }), aarav)
    expect(recurring.priority).toBe('HIGH')
  })

  it('fast-tracks harassment and safety as critical with a 12-hour clock', async () => {
    for (const category of ['HARASSMENT', 'SAFETY'] as const) {
      const created = await createComplaint(draft({ category }), simran)
      expect(created.priority).toBe('CRITICAL')
      expect(hoursUntil(created.dueAt)).toBeLessThanOrEqual(12)
      expect(hoursUntil(created.dueAt)).toBeGreaterThan(10)
    }
  })

  it('notifies the grievance cell that something needs screening', async () => {
    const before = db.notifications.filter((n) => n.userId === 'staff-rahul').length
    const created = await createComplaint(draft(), aarav)
    const after = db.notifications.filter((n) => n.userId === 'staff-rahul')

    expect(after.length).toBe(before + 1)
    expect(after[0].body).toContain(created.reference)
  })

  it('keeps an anonymous submission anonymous from the moment it is created', async () => {
    const created = await createComplaint(draft({ privacy: 'ANONYMOUS' }), simran)
    const asOfficer = await getComplaint(rahul, created.reference)
    expect(asOfficer.complainant.identity).toBeUndefined()
    expect(asOfficer.complainant.displayName).toBe('Anonymous complainant')
  })
})

describe('the student stats add up', () => {
  it('accounts for every complaint across the four tiles', async () => {
    /* Regression guard: ACTION_REQUIRED previously fell through every bucket,
       so the tiles summed to less than the total. */
    const stats = await getStudentStats(aarav)
    expect(stats.underReview + stats.inProgress + stats.resolved).toBe(stats.total)
  })

  it('counts a complaint waiting on the student separately', async () => {
    const stats = await getStudentStats(aarav)
    expect(stats.needsYourInput).toBeGreaterThan(0)
  })
})

describe('the appeal and reopen flow', () => {
  const REF = 'CMP-2026-00121' // resolved, awaiting Aarav's confirmation

  it('closes the complaint when the student accepts the outcome', async () => {
    const closed = await confirmResolution(aarav, REF, 4)

    expect(closed.status).toBe('CLOSED')
    expect(closed.closedAt).toBeDefined()
    expect(closed.satisfactionRating).toBe(4)
    expect(closed.timeline.at(-1)?.detail).toMatch(/you confirmed/i)
  })
})

describe('the appeal path reopens instead of closing', () => {
  const fatima = userById.get('stu-fatima') as User
  let REF: string

  /* A resolved complaint of Fatima's, built rather than assumed. */
  beforeAll(async () => {
    REF = await freshComplaint(fatima, {
      category: 'INFRASTRUCTURE',
      title: 'Washroom fittings broken on the second floor of Block C',
    })
    await assignComplaint(rahul, REF, 'dept-campus', 'staff-suresh')
    await recordOutcome(rahul, REF, 'RESOLVED', {
      findings: 'The taps were replaced and the floor drain was cleared.',
    })
  })

  it('records the appeal, reopens the complaint and resets the deadline', async () => {
    const reason =
      'The taps were replaced but the cubicle latch is still broken, so the original problem is only half fixed.'

    const reopened = await requestReview(fatima, REF, reason)

    expect(reopened.status).toBe('REOPENED')
    expect(reopened.appeal?.reason).toBe(reason)
    expect(reopened.resolvedAt).toBeUndefined()
    expect(reopened.reopenCount).toBe(1)
    /* A fresh first-response window (Campus: 24 hours), handled by the Grievance Officer. */
    expect(hoursUntil(reopened.dueAt)).toBeGreaterThan(22)
    expect(hoursUntil(reopened.dueAt)).toBeLessThanOrEqual(24)
    expect(reopened.assignedToId).toBe('staff-rahul')
    /* The student's own words become part of the conversation. */
    expect(reopened.messages.at(-1)?.body).toBe(reason)
    expect(reopened.messages.at(-1)?.authorRole).toBe('STUDENT')
  })
})

describe('staff actions', () => {
  const fatima = userById.get('stu-fatima') as User
  let REF: string

  /* A freshly submitted, unassigned complaint of Fatima's. */
  beforeAll(async () => {
    REF = await freshComplaint(fatima, {
      category: 'INFRASTRUCTURE',
      title: 'Lamp posts out on the path behind Block C',
    })
  })

  it('assigns to a department, sets the SLA deadline and tells the student', async () => {
    const assigned = await assignComplaint(rahul, REF, 'dept-campus', 'staff-suresh')

    expect(assigned.status).toBe('ASSIGNED')
    expect(assigned.assignedDepartmentId).toBe('dept-campus')
    expect(assigned.assignedToId).toBe('staff-suresh')
    /* Estate & Maintenance has a 24-hour first-response window. */
    expect(hoursUntil(assigned.dueAt)).toBeGreaterThan(22)
    expect(hoursUntil(assigned.dueAt)).toBeLessThanOrEqual(24)

    const studentNotes = db.notifications.filter((n) => n.userId === 'stu-fatima')
    expect(studentNotes[0].kind).toBe('ASSIGNED')
  })

  it('moves the complaint to action required when information is requested', async () => {
    const asked = await askQuestion(
      rahul,
      REF,
      'Can you confirm which of the three lamp posts are out, and roughly what time you pass that way?',
    )

    expect(asked.status).toBe('ACTION_REQUIRED')
    expect(asked.investigation?.questions).toHaveLength(1)
    expect(asked.messages.at(-1)?.isInfoRequest).toBe(true)
  })

  it('clears the block and resumes investigation when the student replies', async () => {
    const replied = await addMessage(fatima, REF, 'All three are out, and I pass at about 8:30 PM.')

    expect(replied.status).toBe('INVESTIGATION')
    expect(replied.timeline.some((event) => event.type === 'INFO_PROVIDED')).toBe(true)
  })

  it('never shows a student-visible message as an internal note', async () => {
    const noted = await addInternalNote(rahul, REF, 'Estate office says the cabling needs replacing.', true)

    /* Staff see the note; the student sees none of it. */
    expect(noted.internalNotes.some((note) => note.restricted)).toBe(true)
    const asStudent = await getComplaint(fatima, REF)
    expect(asStudent.internalNotes).toHaveLength(0)
  })

})

describe('recording an outcome', () => {
  let REF: string
  let maliciousRef: string
  let unsubstantiatedRef: string

  beforeAll(async () => {
    REF = await freshComplaint(aarav, {
      category: 'IT',
      title: 'Computer Networks lab machines missing required software',
    })
    maliciousRef = await freshComplaint(priya, {
      category: 'ACADEMIC',
      title: 'Attendance marked absent despite being present',
    })
    unsubstantiatedRef = await freshComplaint(simran, {
      category: 'ACADEMIC',
      title: 'Scheduled lecture was not taken',
    })
  })

  it('resolves the complaint and shares the findings with the student', async () => {
    const findings = 'The licence was already held; the software was deployed to all 30 machines overnight.'
    const resolved = await recordOutcome(neha, REF, 'RESOLVED', { findings })

    expect(resolved.status).toBe('RESOLVED')
    expect(resolved.resolvedAt).toBeDefined()
    expect(resolved.investigation?.outcome).toBe('RESOLVED')
    expect(resolved.resolutionSummary).toBe(findings)
  })

  it('stores the reviewer and justification on a malicious finding', async () => {
    const target = maliciousRef
    const outcome = await recordOutcome(rahul, target, 'MALICIOUS', {
      findings: 'The attendance register and two witness statements place the student elsewhere.',
      justification: 'Register scan and statements contradict the account given.',
      reviewerId: ananya.id,
    })

    expect(outcome.investigation?.outcome).toBe('MALICIOUS')
    expect(outcome.investigation?.reviewerConfirmedById).toBe(ananya.id)
    expect(outcome.investigation?.outcomeJustification).toBeTruthy()
  })

  it('flags a malicious finding as sensitive in the audit log', async () => {
    const entry = db.auditLogs.find((log) => log.action === 'complaint.outcome.recorded')
    expect(entry?.sensitive).toBe(true)
  })

  it('does not treat unsubstantiated as false anywhere in the record', async () => {
    const target = unsubstantiatedRef
    const unsub = await recordOutcome(rahul, target, 'UNSUBSTANTIATED', {
      findings: 'The duty roster shows a substitute was assigned; attendance could not be confirmed either way.',
    })

    expect(unsub.investigation?.outcome).toBe('UNSUBSTANTIATED')
    /* It still resolves — an unproven allegation is not a dismissed one. */
    expect(unsub.status).toBe('RESOLVED')
  })
})

describe('filtering and pagination', () => {
  beforeEach(() => {
    /* No shared mutation needed; listing is read-only. */
  })

  it('finds a complaint by its reference', async () => {
    const page = await listComplaints(rahul, { query: '00142' })
    expect(page.items).toHaveLength(1)
    expect(page.items[0].reference).toBe(CONFIDENTIAL)
  })

  it('filters by category and by priority', async () => {
    const hostel = await listComplaints(rahul, { category: 'HOSTEL', pageSize: 100 })
    expect(hostel.items.length).toBeGreaterThan(0)
    hostel.items.forEach((c) => {
      expect(c.category).toBe('HOSTEL')
    })

    const critical = await listComplaints(rahul, { priority: 'CRITICAL', pageSize: 100 })
    critical.items.forEach((c) => {
      expect(c.priority).toBe('CRITICAL')
    })
  })

  it('clamps an out-of-range page instead of returning nothing', async () => {
    const page = await listComplaints(rahul, { page: 999, pageSize: 5 })
    expect(page.page).toBe(page.totalPages)
    expect(page.items.length).toBeGreaterThan(0)
  })
})

/* ------------------------------------------------- department scoping */

const cseOfficer = userById.get('off-cse') as User
const meOfficer = userById.get('off-me') as User

describe('complaints stay in their own department', () => {
  it('routes a complaint to the one officer of the chosen block', async () => {
    const ref = await freshComplaint(aarav, { block: 'CSE', complaintType: 'INFRASTRUCTURE' })
    const view = await getComplaint(rahul, ref)
    expect(view.block).toBe('CSE')
    expect(view.assignedToId).toBe(cseOfficer.id)
  })

  it('notifies the department officer when a complaint arrives', async () => {
    const before = db.notifications.filter((n) => n.userId === cseOfficer.id).length
    await freshComplaint(aarav, { block: 'CSE' })
    const after = db.notifications.filter((n) => n.userId === cseOfficer.id).length
    expect(after).toBe(before + 1)
  })

  it('shows a department officer only their own department', async () => {
    const cseRef = await freshComplaint(aarav, { block: 'CSE' })
    const meRef = await freshComplaint(aarav, { block: 'ME' })

    const list = await listComplaints(cseOfficer, { pageSize: 200 })
    const refs = list.items.map((complaint) => complaint.reference)
    expect(refs).toContain(cseRef)
    expect(refs).not.toContain(meRef)
    list.items.forEach((complaint) => {
      expect(complaint.block).toBe('CSE')
    })

    await expect(getComplaint(cseOfficer, meRef)).rejects.toMatchObject({ status: 403 })
  })

  it('lets the grievance officer see every department', async () => {
    const ceRef = await freshComplaint(aarav, { block: 'CE' })
    const hostelRef = await freshComplaint(aarav, { block: 'HOSTEL' })

    const ce = await listComplaints(rahul, { block: 'CE', pageSize: 200 })
    const hostel = await listComplaints(rahul, { block: 'HOSTEL', pageSize: 200 })
    expect(ce.items.map((complaint) => complaint.reference)).toContain(ceRef)
    expect(hostel.items.map((complaint) => complaint.reference)).toContain(hostelRef)
  })
})

describe('transferring to the grievance officer', () => {
  it('hands the complaint up and leaves the department read-only', async () => {
    const ref = await freshComplaint(aarav, { block: 'CSE' })
    const moved = await transferToGrievanceOfficer(
      cseOfficer,
      ref,
      'Involves a senior faculty member, so it needs the Grievance Officer.',
    )

    expect(moved.transfer?.byId).toBe(cseOfficer.id)
    expect(moved.assignedToId).toBe(rahul.id)
    expect(moved.timeline.some((event) => event.type === 'TRANSFERRED')).toBe(true)

    /* The department officer can still follow it, but not act on it. */
    await expect(getComplaint(cseOfficer, ref)).resolves.toMatchObject({ reference: ref })
    await expect(addMessage(cseOfficer, ref, 'Replying after the transfer')).rejects.toMatchObject({
      status: 403,
    })

    const replied = await addMessage(rahul, ref, 'The Grievance Officer is looking into this.')
    expect(replied.messages.at(-1)?.authorId).toBe(rahul.id)
  })

  it('tells the complainant and the grievance officer', async () => {
    const ref = await freshComplaint(aarav, { block: 'CSE' })
    const grievanceBefore = db.notifications.filter((n) => n.userId === rahul.id).length
    const studentBefore = db.notifications.filter((n) => n.userId === aarav.id).length

    await transferToGrievanceOfficer(cseOfficer, ref, 'Needs action across departments.')

    expect(db.notifications.filter((n) => n.userId === rahul.id).length).toBe(grievanceBefore + 1)
    expect(db.notifications.filter((n) => n.userId === aarav.id).length).toBe(studentBefore + 1)
  })

  it('refuses another department, and a transfer with no real reason', async () => {
    const ref = await freshComplaint(aarav, { block: 'CSE' })

    await expect(
      transferToGrievanceOfficer(meOfficer, ref, 'This is not even my department.'),
    ).rejects.toMatchObject({ status: 403 })
    await expect(transferToGrievanceOfficer(cseOfficer, ref, 'short')).rejects.toMatchObject({
      status: 400,
    })
  })
})

describe('progress by department', () => {
  it('gives the grievance officer one row per department', async () => {
    await freshComplaint(aarav, { block: 'WORKSHOP' })
    const rows = await getDepartmentOverview(rahul)
    expect(rows).toHaveLength(7)
    expect(rows.find((row) => row.block === 'WORKSHOP')?.total).toBeGreaterThan(0)
    expect(rows.find((row) => row.block === 'CSE')?.officerName).toBe(cseOfficer.name)
  })

  it('is not available to a department officer', async () => {
    await expect(getDepartmentOverview(cseOfficer)).rejects.toMatchObject({ status: 403 })
  })
})

describe('analytics', () => {
  it('counts complaints for the grievance officer', async () => {
    await freshComplaint(aarav, {
      block: 'CSE',
      complaintType: 'LAB_EQUIPMENT',
      category: 'INFRASTRUCTURE',
    })
    const analytics = await getAnalytics(rahul)

    expect(analytics.total).toBe(db.complaints.length)
    expect(analytics.byDepartment).toHaveLength(7)
    expect(analytics.byDepartment.reduce((sum, entry) => sum + entry.count, 0)).toBeLessThanOrEqual(
      analytics.total,
    )
    expect(analytics.perDay).toHaveLength(7)
    expect(analytics.bySubmitter.students + analytics.bySubmitter.teachers).toBe(analytics.total)
    expect(analytics.resolutionRate).toBeGreaterThanOrEqual(0)
    expect(analytics.resolutionRate).toBeLessThanOrEqual(100)
  })

  it('lists the most frequent complaint first', async () => {
    const analytics = await getAnalytics(rahul)
    const counts = analytics.topIssues.map((issue) => issue.count)
    expect(counts.length).toBeGreaterThan(0)
    expect(counts.length).toBeLessThanOrEqual(5)
    expect(counts).toEqual([...counts].sort((a, b) => b - a))
  })

  it('is refused to a department officer and to a student', async () => {
    await expect(getAnalytics(cseOfficer)).rejects.toMatchObject({ status: 403 })
    await expect(getAnalytics(aarav)).rejects.toMatchObject({ status: 403 })
  })
})

describe('deadlines follow the response windows', () => {
  const fatima = userById.get('stu-fatima') as User

  it('gives a block complaint its block’s first-response window', async () => {
    const created = await createComplaint(
      draft({ block: 'CSE', complaintType: 'LAB_EQUIPMENT', category: 'INFRASTRUCTURE' }),
      fatima,
    )
    expect(hoursUntil(created.dueAt)).toBeGreaterThan(22)
    expect(hoursUntil(created.dueAt)).toBeLessThanOrEqual(24)
  })

  it('moves to the resolution window once staff first respond', async () => {
    const created = await createComplaint(
      draft({ block: 'HOSTEL', complaintType: 'MESS_FOOD', category: 'HOSTEL' }),
      fatima,
    )
    const replied = await addMessage(rahul, created.reference, 'We have asked the mess contractor to explain.')
    expect(replied.firstRespondedAt).toBeDefined()
    /* Hostel: 72 hours from arrival. */
    expect(hoursUntil(replied.dueAt)).toBeGreaterThan(70)
    expect(hoursUntil(replied.dueAt)).toBeLessThanOrEqual(72)

    /* A second reply does not move it again. */
    const again = await addMessage(rahul, created.reference, 'The contractor has replied.')
    expect(again.dueAt).toBe(replied.dueAt)
  })
})

describe('resolving and closing follow the rules', () => {
  const fatima = userById.get('stu-fatima') as User
  let REF: string

  beforeAll(async () => {
    REF = await freshComplaint(fatima, { category: 'INFRASTRUCTURE', title: 'Broken bench outside the library' })
  })

  it('will not resolve or close through the status control', async () => {
    await expect(changeStatus(rahul, REF, 'RESOLVED')).rejects.toMatchObject({ status: 400 })
    await expect(changeStatus(rahul, REF, 'CLOSED')).rejects.toMatchObject({ status: 400 })
  })

  it('will not close a complaint that has no recorded outcome', async () => {
    await expect(closeComplaint(rahul, REF)).rejects.toMatchObject({ status: 409 })
  })

  it('closes once an outcome is recorded, and tells the complainant', async () => {
    await recordOutcome(rahul, REF, 'RESOLVED', { findings: 'The bench was repaired by the estate team.' })
    const closed = await closeComplaint(rahul, REF, 'Repair confirmed on site.')
    expect(closed.status).toBe('CLOSED')
    const latest = db.notifications.find((n) => n.userId === 'stu-fatima' && n.complaintReference === REF)
    expect(latest?.title).toBe('Your complaint has been closed')
  })
})

describe('reopening is limited', () => {
  const fatima = userById.get('stu-fatima') as User
  const reason = 'It is still happening every evening, exactly as described before.'

  async function resolved() {
    const ref = await freshComplaint(fatima, { category: 'INFRASTRUCTURE', title: 'Water cooler leaking in Block A' })
    await recordOutcome(rahul, ref, 'RESOLVED', { findings: 'The cooler was serviced.' })
    return ref
  }

  it('allows at most two reopenings', async () => {
    const ref = await resolved()
    await requestReview(fatima, ref, reason)
    await recordOutcome(rahul, ref, 'RESOLVED', { findings: 'Serviced again.' })
    await requestReview(fatima, ref, reason)
    await recordOutcome(rahul, ref, 'RESOLVED', { findings: 'Replaced the cooler.' })
    await expect(requestReview(fatima, ref, reason)).rejects.toMatchObject({ status: 409 })
  })

  it('only within 14 days of the outcome', async () => {
    const ref = await resolved()
    const stored = db.complaints.find((c) => c.reference === ref)
    if (!stored) throw new Error('missing complaint')
    stored.resolvedAt = new Date(Date.now() - 15 * 86_400_000).toISOString()
    await expect(requestReview(fatima, ref, reason)).rejects.toMatchObject({ status: 409 })
  })

  it('still works after the complaint is closed, inside the window', async () => {
    const ref = await resolved()
    await closeComplaint(rahul, ref)
    const reopened = await requestReview(fatima, ref, reason)
    expect(reopened.status).toBe('REOPENED')
    expect(reopened.closedAt).toBeUndefined()
  })

  it('is refused to anyone but the complainant', async () => {
    const ref = await resolved()
    await expect(requestReview(aarav, ref, reason)).rejects.toBeInstanceOf(ApiError)
  })
})

describe('"me too" on someone else’s complaint', () => {
  const fatima = userById.get('stu-fatima') as User
  const hostelDraft = (title: string) =>
    draft({ block: 'HOSTEL', complaintType: 'WATER_ELECTRICITY', category: 'HOSTEL', title })

  it('finds an open facility complaint by another student and lets them join it', async () => {
    const original = await createComplaint(hostelDraft('No hot water in the Block C washrooms'), fatima)
    const matches = await similarComplaints(aarav, {
      block: 'HOSTEL',
      typeLabel: 'Water / Electricity',
      title: 'Block C washrooms have no hot water',
    })
    const match = matches.find((item) => item.reference === original.reference)
    expect(match).toBeDefined()
    /* Nothing that identifies the reporter. */
    expect(Object.keys(match ?? {}).sort()).toEqual(
      ['reference', 'reports', 'status', 'submittedAt', 'supported', 'title', 'typeLabel'].sort(),
    )

    const joined = await supportComplaint(aarav, original.reference)
    expect(joined.reports).toBe(2)
    /* Joining twice changes nothing. */
    expect((await supportComplaint(aarav, original.reference)).reports).toBe(2)

    const staffView = await getComplaint(rahul, original.reference)
    expect(staffView.supporterCount).toBe(1)
    expect(staffView).not.toHaveProperty('supporters')
  })

  it('tells supporters when it is resolved, without a link they cannot open', async () => {
    const original = await createComplaint(hostelDraft('Water cooler on floor 2 leaking'), fatima)
    await supportComplaint(aarav, original.reference)
    await recordOutcome(rahul, original.reference, 'RESOLVED', { findings: 'The cooler was repaired.' })
    const note = db.notifications.find((n) => n.userId === aarav.id && n.title === 'A problem you reported has an outcome')
    expect(note).toBeDefined()
    expect(note?.complaintReference).toBeUndefined()
  })

  it('refuses anonymous complaints and your own', async () => {
    const anonymous = await createComplaint(
      { ...hostelDraft('Lights out on the hostel staircase'), privacy: 'ANONYMOUS' },
      fatima,
    )
    await expect(supportComplaint(aarav, anonymous.reference)).rejects.toMatchObject({ status: 404 })
    const own = await createComplaint(hostelDraft('Fan not working in room 12'), aarav)
    await expect(supportComplaint(aarav, own.reference)).rejects.toMatchObject({ status: 404 })
  })
})

describe('analytics insights', () => {
  it('includes response figures and can be scoped to one month', async () => {
    const all = await getAnalytics(rahul)
    expect(all.insights.departments).toHaveLength(7)
    const month = new Date().toISOString().slice(0, 7)
    const scoped = await getAnalytics(rahul, { month })
    expect(scoped.period?.month).toBe(month)
    expect(scoped.total).toBeLessThanOrEqual(all.total)
    await expect(getAnalytics(rahul, { month: 'soon' })).rejects.toMatchObject({ status: 400 })
  })
})
