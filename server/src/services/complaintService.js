import crypto from 'node:crypto'

import {
  BLOCK_IDS,
  BLOCK_LABELS,
  CATEGORIES,
  OUTCOMES,
  PRIORITIES,
  PRIVACY_MODES,
  STATUS,
  departmentById,
} from '../lib/constants.js'
import { ApiError, oneOf, str } from '../lib/http.js'
import {
  canAccessDepartment,
  canActOnComplaint,
  canAddInternalNote,
  canAssign,
  canChangePriority,
  canChangeStatus,
  canCloseComplaint,
  canConfirmMaliciousFinding,
  canRecordOutcome,
  canSeeRestrictedNotes,
  canTransferComplaint,
  canViewAnalytics,
  hasOversight,
  isComplainant,
  isDepartmentOfficer,
  isStaff,
} from '../lib/permissions.js'
import { markFirstResponse, reopenEligibility, startClock } from '../lib/deadlines.js'
import { computeInsights, monthPeriod } from '../lib/insights.js'
import { ME_TOO_WINDOW_DAYS, findSimilar, isOpenForMeToo } from '../lib/similarity.js'
import { isOverdueNow, referencedUserIds, toView } from '../lib/view.js'
import { Complaint, NESTED_PATHS } from '../models/Complaint.js'
import { AuditLog, Counter, Notification, Upload } from '../models/misc.js'
import { User } from '../models/User.js'
import { emailNotifications } from './notificationEmail.js'
import { withUrl } from './storage.js'

/** The superior Grievance Officer's account id, fixed by the seed script. */
export const GRIEVANCE_OFFICER_ID = 'staff-rahul'

export const newId = (prefix) => `${prefix}-${crypto.randomBytes(6).toString('hex')}`
const nowIso = () => new Date().toISOString()
const hoursFromNow = (hours) => new Date(Date.now() + hours * 3_600_000).toISOString()
const isOpen = (status) => STATUS[status]?.open === true
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/* ------------------------------------------------------------------ lookup */

export async function officerForBlock(block) {
  if (!block) return null
  return User.findOne({ role: 'DEPARTMENT_OFFICER', officerBlock: block }).lean()
}

async function findDoc(idOrReference) {
  const complaint = await Complaint.findOne({
    $or: [{ id: idOrReference }, { reference: idOrReference }],
  })
  if (!complaint) throw new ApiError('Complaint not found.', 404)
  return complaint
}

/** Throws 403 unless this person may read the complaint at all. */
export function assertCanRead(complaint, viewer) {
  if (isComplainant(viewer.role) && complaint.studentId !== viewer.id) {
    throw new ApiError('You do not have access to this complaint.', 403)
  }
  if (isDepartmentOfficer(viewer.role) && !canAccessDepartment(viewer, complaint.block)) {
    throw new ApiError('This complaint belongs to another department.', 403)
  }
  if (!isComplainant(viewer.role) && !isStaff(viewer.role)) {
    throw new ApiError('You do not have access to this complaint.', 403)
  }
}

/** The Mongo filter for "complaints this person may see at all". */
function scopeFilter(viewer) {
  if (isComplainant(viewer.role)) return { studentId: viewer.id }
  if (isDepartmentOfficer(viewer.role)) return { block: viewer.officerBlock ?? '__none__' }
  if (hasOversight(viewer.role)) return {}
  return { _id: null }
}

/* ------------------------------------------------------------------- views */

/**
 * Builds privacy-checked views for a set of stored complaints, plus the small
 * directory of people those views mention so the website can show names.
 */
export async function buildViews(docs, viewer) {
  const plain = docs.map((doc) => (typeof doc.toObject === 'function' ? doc.toObject() : doc))
  const authorIds = [...new Set(plain.map((complaint) => complaint.studentId))]
  const authors = await User.find({ id: { $in: authorIds } }).lean()
  const authorById = new Map(authors.map((author) => [author.id, author]))

  const views = plain.map((complaint) =>
    toView(complaint, viewer, authorById.get(complaint.studentId), withUrl),
  )

  const wanted = [...new Set(views.flatMap((view) => referencedUserIds(view)))]
  const found = wanted.length ? await User.find({ id: { $in: wanted } }).lean() : []
  const people = found
    .filter((user) => isStaff(user.role) || user.id === viewer.id || views.some((view) => view.complainant?.identity?.id === user.id))
    .map((user) => ({
      id: user.id,
      name: user.name,
      initials: user.initials,
      role: user.role,
      title: user.title,
    }))

  return { views, people }
}

/* ----------------------------------------------------------------- listing */

const PRIORITY_WEIGHT = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1 }

export async function listComplaints(viewer, params = {}) {
  const page = Math.max(1, Number.parseInt(params.page, 10) || 1)
  const pageSize = Math.min(100, Math.max(1, Number.parseInt(params.pageSize, 10) || 10))
  const sort = ['recent', 'priority', 'due'].includes(params.sort) ? params.sort : 'recent'

  const filter = { ...scopeFilter(viewer) }
  const { status, category, priority, block, assignedToId, departmentId, from, query } = params

  if (status && status !== 'ALL') filter.status = String(status)
  if (category && category !== 'ALL') filter.category = String(category)
  if (priority && priority !== 'ALL') filter.priority = String(priority)
  if (block && block !== 'ALL' && !isDepartmentOfficer(viewer.role)) filter.block = String(block)
  if (assignedToId) filter.assignedToId = String(assignedToId)
  if (departmentId) filter.assignedDepartmentId = String(departmentId)
  if (params.transferred === true || params.transferred === 'true' || params.transferred === '1') {
    filter.transfer = { $exists: true, $ne: null }
  }
  if (from) filter.submittedAt = { $gte: String(from) }

  if (query && String(query).trim()) {
    const needle = String(query).trim().slice(0, 100)
    const pattern = new RegExp(escapeRegex(needle), 'i')
    const categoryKeys = Object.entries(CATEGORIES)
      .filter(([, meta]) => pattern.test(meta.label))
      .map(([key]) => key)
    filter.$or = [
      { reference: pattern },
      { title: pattern },
      { description: pattern },
      { location: pattern },
      ...(categoryKeys.length ? [{ category: { $in: categoryKeys } }] : []),
    ]
  }

  /* Sort on a light projection, then load only the page that is shown. */
  const light = await Complaint.find(filter, { id: 1, priority: 1, status: 1, dueAt: 1, updatedAt: 1 }).lean()
  light.sort((a, b) => {
    if (sort === 'priority') {
      const diff = PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority]
      if (diff !== 0) return diff
    }
    if (sort === 'due') {
      /* Resolved and closed complaints owe nothing, so they sort last. */
      const finished = (item) => item.status === 'RESOLVED' || item.status === 'CLOSED'
      const due = (item) =>
        item.dueAt && !finished(item) ? new Date(item.dueAt).getTime() : Number.MAX_SAFE_INTEGER
      const diff = due(a) - due(b)
      if (diff !== 0) return diff
    }
    return b.updatedAt.localeCompare(a.updatedAt)
  })

  const total = light.length
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const safePage = Math.min(page, totalPages)
  const ids = light.slice((safePage - 1) * pageSize, safePage * pageSize).map((item) => item.id)

  const docs = await Complaint.find({ id: { $in: ids } }).lean()
  const order = new Map(ids.map((id, index) => [id, index]))
  docs.sort((a, b) => order.get(a.id) - order.get(b.id))

  const { views, people } = await buildViews(docs, viewer)
  return { items: views, total, page: safePage, pageSize, totalPages, people }
}

export async function getComplaint(viewer, idOrReference) {
  const doc = await findDoc(idOrReference)
  assertCanRead(doc, viewer)
  const { views, people } = await buildViews([doc], viewer)
  /* Opening a confidential complainant's identity is always recorded. */
  if (doc.privacy === 'CONFIDENTIAL' && views[0]?.complainant?.identity) {
    await AuditLog.create({
      id: newId('aud'), at: nowIso(), actorId: viewer.id, actorRole: viewer.role,
      action: 'identity.viewed', entity: 'complaint', entityRef: doc.reference,
      summary: 'Opened a confidential complainant’s identity.', sensitive: true,
    })
  }
  return { complaint: views[0], people }
}

/* ---------------------------------------------------------------- creation */

async function nextReference() {
  const year = new Date().getFullYear()
  const counter = await Counter.findOneAndUpdate(
    { _id: `complaint-${year}` },
    { $inc: { seq: 1 } },
    { upsert: true, new: true },
  )
  return `CMP-${year}-${String(counter.seq).padStart(5, '0')}`
}

/** Moves previously uploaded files onto a record, checking they are the sender's own. */
async function claimUploads(ids, viewer) {
  if (!ids || ids.length === 0) return []
  if (!Array.isArray(ids) || ids.length > 10) throw new ApiError('You can attach up to 10 files.', 400)
  const uploads = await Upload.find({ id: { $in: ids.map(String) }, ownerId: viewer.id }).lean()
  if (uploads.length !== new Set(ids).size) {
    throw new ApiError('One of the attached files could not be found. Please upload it again.', 400)
  }
  await Upload.deleteMany({ id: { $in: uploads.map((upload) => upload.id) } })
  return uploads.map((upload) => ({
    id: upload.id,
    filename: upload.filename,
    mimeType: upload.mimeType,
    size: upload.size,
    uploadedAt: upload.uploadedAt,
    uploadedById: viewer.id,
    publicId: upload.publicId,
    resourceType: upload.resourceType,
  }))
}

export function makeContext(viewer, complaint) {
  const audits = []
  const notifications = []
  const emails = []
  return {
    audit(action, summary, sensitive = false) {
      /* An anonymous complainant's own actions are never attributed, not even in the audit trail. */
      const anonymous = complaint.privacy === 'ANONYMOUS' && isComplainant(viewer.role)
      audits.push({
        id: newId('aud'), at: nowIso(), actorId: anonymous ? 'anonymous' : viewer.id,
        actorRole: viewer.role, action, entity: 'complaint', entityRef: complaint.reference,
        summary, sensitive,
      })
    },
    /** `{ email: true }` also sends an email copy (when email is configured). */
    notify(userId, kind, title, body, { email = false, link = true } = {}) {
      if (!userId || userId === viewer.id) return
      const notification = {
        id: newId('ntf'), kind, title, body, at: nowIso(), read: false, userId,
        /* People who only said "me too" cannot open the complaint, so they get no link to it. */
        ...(link ? { complaintId: complaint.id, complaintReference: complaint.reference } : {}),
      }
      notifications.push(notification)
      if (email) emails.push(notification)
    },
    timeline(type, label, options = {}) {
      complaint.timeline.push({ id: newId('tl'), type, label, at: nowIso(), ...options })
    },
    async watchers() {
      const ids = new Set()
      if (complaint.assignedToId) ids.add(complaint.assignedToId)
      const officer = await officerForBlock(complaint.block)
      if (officer) ids.add(officer.id)
      ids.add(GRIEVANCE_OFFICER_ID)
      return [...ids]
    },
    async flush() {
      if (audits.length) await AuditLog.insertMany(audits)
      if (notifications.length) await Notification.insertMany(notifications)
      emailNotifications(emails)
    },
  }
}

export async function createComplaint(viewer, draft) {
  if (!isComplainant(viewer.role)) throw new ApiError('Only students and teachers can submit complaints.', 403)

  const category = oneOf(draft.category, Object.keys(CATEGORIES), 'Category')
  const isTeacher = viewer.role === 'TEACHER'
  /* Teachers are always identified; the privacy step does not exist for them. */
  const privacy = isTeacher ? 'NORMAL' : oneOf(draft.privacy ?? 'NORMAL', PRIVACY_MODES, 'Privacy')
  const block = oneOf(draft.block, BLOCK_IDS, 'Block', { optional: true })
  const title = str(draft.title, 'Title', { min: 5, max: 150 })
  const description = str(draft.description, 'Description', { min: 20, max: 5000 })
  const meta = CATEGORIES[category]
  const priority = meta.sensitive ? 'CRITICAL' : draft.hasHappenedBefore ? 'HIGH' : 'MEDIUM'
  const attachments = await claimUploads(draft.attachmentIds, viewer)
  const officer = await officerForBlock(block)
  const at = nowIso()

  const complaint = new Complaint({
    id: newId('cmp'),
    reference: await nextReference(),
    title,
    description,
    category,
    block,
    typeLabel: str(draft.typeLabel, 'Complaint type', { max: 60, optional: true }),
    assignedToId: officer?.id,
    status: 'SUBMITTED',
    priority,
    privacy,
    studentId: viewer.id,
    authorRole: viewer.role,
    submittedAt: at,
    updatedAt: at,
    incidentAt: str(draft.incidentAt, 'Incident date', { max: 40, optional: true }),
    location: str(draft.location, 'Location', { max: 200, optional: true }),
    involvedParties: str(draft.involvedParties, 'Involved parties', { max: 500, optional: true }),
    hasHappenedBefore: typeof draft.hasHappenedBefore === 'boolean' ? draft.hasHappenedBefore : undefined,
    witnesses: oneOf(draft.witnesses, ['YES', 'NO', 'PREFER_NOT_TO_SAY'], 'Witnesses', { optional: true }),
    attachments,
    timeline: [],
    messages: [],
    internalNotes: [],
  })

  /* The deadline comes from the block's (or, for harassment and safety, the
     grievance cell's) first-response window, the same one staff see in Settings. */
  startClock(complaint, new Date(at))

  const ctx = makeContext(viewer, complaint)
  ctx.timeline('SUBMITTED', 'Complaint submitted', {
    detail: block
      ? `Sent to the ${BLOCK_LABELS[block]} department officer for screening.`
      : 'Received by the Grievance Cell and queued for screening.',
    actorId: viewer.id,
  })
  ctx.audit('complaint.created', `Submitted a ${meta.label} complaint.`)
  if (officer) {
    ctx.notify(officer.id, 'ASSIGNED', 'A new complaint needs screening', `${complaint.reference} — ${title}`, { email: true })
  }
  /* The Grievance Officer receives a record of every complaint. */
  ctx.notify(
    GRIEVANCE_OFFICER_ID,
    'UPDATE',
    block ? `New complaint in ${BLOCK_LABELS[block]}` : 'A new complaint needs screening',
    `${complaint.reference} — ${title}`,
  )

  await complaint.save()
  await ctx.flush()
  const { views, people } = await buildViews([complaint], viewer)
  return { complaint: views[0], people }
}

/* --------------------------------------------------------------- mutations */

/**
 * Loads, authorises, changes, saves and returns a complaint. `apply` receives
 * the live document and a context for the timeline, audit trail and notices.
 */
async function mutate(viewer, idOrReference, apply) {
  const complaint = await findDoc(idOrReference)
  assertCanRead(complaint, viewer)
  if (isDepartmentOfficer(viewer.role) && !canActOnComplaint(viewer, complaint)) {
    throw new ApiError('This complaint was transferred to the Grievance Officer, who handles it from here.', 403)
  }

  const ctx = makeContext(viewer, complaint)
  await apply(complaint, ctx)
  complaint.updatedAt = nowIso()
  NESTED_PATHS.forEach((path) => complaint.markModified(path))
  await complaint.save()
  await ctx.flush()

  const { views, people } = await buildViews([complaint], viewer)
  return { complaint: views[0], people }
}

const requireStaff = (viewer, allowed, message) => {
  if (!allowed(viewer.role)) throw new ApiError(message, 403)
}
const requireComplainant = (viewer, complaint) => {
  if (!isComplainant(viewer.role) || complaint.studentId !== viewer.id) {
    throw new ApiError('Only the person who submitted this complaint can do that.', 403)
  }
}

/** A reply in the conversation the complainant can read. */
export function addMessage(viewer, ref, body) {
  const text = str(body.body, 'Message', { max: 5000, optional: true })
  const wantsInfo = body.isInfoRequest === true && isStaff(viewer.role)

  return mutate(viewer, ref, async (complaint, ctx) => {
    const attachments = await claimUploads(body.attachmentIds, viewer)
    if (!text && attachments.length === 0) throw new ApiError('Write a message or attach a file.', 400)

    complaint.messages.push({
      id: newId('msg'),
      authorId: viewer.id,
      authorRole: viewer.role,
      body: text || 'Shared a document.',
      at: nowIso(),
      isInfoRequest: wantsInfo || undefined,
      attachments: attachments.length ? attachments : undefined,
    })

    if (isComplainant(viewer.role)) {
      ctx.timeline('INFO_PROVIDED', 'You replied to the investigation team', { actorId: viewer.id })
      if (complaint.status === 'ACTION_REQUIRED') {
        complaint.status = 'INVESTIGATION'
        ctx.timeline('STATUS_CHANGED', 'Investigation resumed', {
          detail: 'Your reply was received, so the team has resumed work.',
        })
      }
      for (const id of await ctx.watchers()) {
        ctx.notify(id, 'UPDATE', 'A complainant replied on a complaint you handle', `${complaint.reference} — a new reply is waiting for you.`)
      }
    } else {
      markFirstResponse(complaint)
      ctx.timeline(
        wantsInfo ? 'INFO_REQUESTED' : 'STATUS_CHANGED',
        wantsInfo ? 'Additional information requested' : 'Update shared with student',
        { actorId: viewer.id },
      )
      if (wantsInfo) complaint.status = 'ACTION_REQUIRED'
      ctx.notify(
        complaint.studentId,
        wantsInfo ? 'INFO_REQUESTED' : 'UPDATE',
        wantsInfo ? 'The investigation team requested more information' : 'A new update has been added to your complaint',
        `${complaint.reference} — ${complaint.title}`,
        { email: true },
      )
    }

    ctx.audit(
      wantsInfo ? 'complaint.info.requested' : 'complaint.message.sent',
      wantsInfo ? 'Requested additional information from the complainant.' : 'Posted a message in the complaint conversation.',
    )
  })
}

export function addInternalNote(viewer, ref, body) {
  requireStaff(viewer, canAddInternalNote, 'Only staff can add internal notes.')
  const text = str(body.body, 'Note', { min: 1, max: 5000 })
  const restricted = body.restricted === true && canSeeRestrictedNotes(viewer.role)

  return mutate(viewer, ref, (complaint, ctx) => {
    complaint.internalNotes.push({ id: newId('note'), authorId: viewer.id, body: text, at: nowIso(), restricted })
    ctx.timeline('NOTE_ADDED', 'Internal note added', { actorId: viewer.id, internal: true })
    ctx.audit('complaint.note.added', restricted ? 'Added a restricted internal note.' : 'Added an internal note.')
  })
}

export function assignComplaint(viewer, ref, body) {
  requireStaff(viewer, canAssign, 'Only the Grievance Officer can assign complaints.')
  const departmentId = str(body.departmentId, 'Department', { max: 60 })
  const department = departmentById.get(departmentId)
  if (!department) throw new ApiError('That department does not exist.', 400)

  return mutate(viewer, ref, async (complaint, ctx) => {
    let officer = null
    if (body.officerId) {
      officer = await User.findOne({ id: String(body.officerId) }).lean()
      if (!officer || !isStaff(officer.role)) throw new ApiError('That officer does not exist.', 400)
    }
    const reassigning = Boolean(complaint.assignedDepartmentId)
    complaint.assignedDepartmentId = departmentId
    complaint.assignedToId = officer?.id
    complaint.status = 'ASSIGNED'
    /* The new department's first-response window starts now. */
    startClock(complaint)

    ctx.timeline(reassigning ? 'REASSIGNED' : 'ASSIGNED', `${reassigning ? 'Reassigned' : 'Assigned'} to ${department.name}`, {
      detail: officer ? `${officer.name} is handling this complaint.` : undefined,
      actorId: viewer.id,
    })
    ctx.audit('complaint.assigned', `Assigned to ${department.name}${officer ? ` (${officer.name})` : ''}.`)
    ctx.notify(complaint.studentId, 'ASSIGNED', 'Your complaint has been assigned', `Your complaint ${complaint.reference} has been assigned to the ${department.name}.`)
    if (officer) {
      ctx.notify(officer.id, 'ASSIGNED', 'A complaint was assigned to you', `${complaint.reference} was assigned to you by ${viewer.name}.`, { email: true })
    }
  })
}

/** Statuses staff may set directly. */
const SETTABLE_STATUSES = ['SUBMITTED', 'UNDER_REVIEW', 'ASSIGNED', 'INVESTIGATION', 'ACTION_REQUIRED']

export function changeStatus(viewer, ref, body) {
  requireStaff(viewer, canChangeStatus, 'Only staff can change a complaint’s status.')
  const status = oneOf(body.status, Object.keys(STATUS), 'Status')
  /* Resolving, closing and reopening each have their own action with their own checks. */
  if (!SETTABLE_STATUSES.includes(status)) {
    throw new ApiError('Record an outcome to resolve a complaint, then close it from the Close action.', 400)
  }
  const detail = str(body.detail, 'Detail', { max: 1000, optional: true })

  return mutate(viewer, ref, (complaint, ctx) => {
    if (complaint.status === 'RESOLVED' || complaint.status === 'CLOSED') {
      throw new ApiError('This complaint already has an outcome. It reopens only if the complainant asks for a review.', 409)
    }
    const previous = STATUS[complaint.status].label
    complaint.status = status
    if (status !== 'SUBMITTED') markFirstResponse(complaint)
    if (status === 'INVESTIGATION' && !complaint.investigation) {
      complaint.investigation = { startedAt: nowIso(), leadInvestigatorId: viewer.id, questions: [], actionsTaken: [] }
    }
    ctx.timeline('STATUS_CHANGED', `Status changed to ${STATUS[status].label}`, { detail, actorId: viewer.id })
    ctx.audit('complaint.status.changed', `Status changed from ${previous} to ${STATUS[status].label}.`)
    ctx.notify(complaint.studentId, 'STATUS_CHANGED', 'Your complaint status changed', `${complaint.reference} is now ${STATUS[status].label.toLowerCase()}.`)
  })
}

export function changePriority(viewer, ref, body) {
  requireStaff(viewer, canChangePriority, 'Only staff can change priority.')
  const priority = oneOf(body.priority, PRIORITIES, 'Priority')
  const reason = str(body.reason, 'Reason', { max: 1000, optional: true })

  return mutate(viewer, ref, (complaint, ctx) => {
    const previous = complaint.priority
    complaint.priority = priority
    ctx.timeline('PRIORITY_CHANGED', `Priority set to ${priority.toLowerCase()}`, { detail: reason, actorId: viewer.id })
    ctx.audit('complaint.priority.changed', `Priority changed from ${previous} to ${priority}.`)
  })
}

export function recordOutcome(viewer, ref, body) {
  requireStaff(viewer, canRecordOutcome, 'Only staff can record an outcome.')
  const outcome = oneOf(body.outcome, OUTCOMES, 'Outcome')
  const findings = str(body.findings, 'Findings', { min: 5, max: 5000 })
  const justification = str(body.justification, 'Justification', { max: 2000, optional: true })
  const resolutionSummary = str(body.resolutionSummary, 'Resolution summary', { max: 5000, optional: true })

  return mutate(viewer, ref, async (complaint, ctx) => {
    if (complaint.status === 'CLOSED') throw new ApiError('This complaint is already closed.', 409)
    let reviewerId
    if (outcome === 'MALICIOUS') {
      /* The "malicious complaint" finding needs a written reason and a second, senior reviewer. */
      if (!justification) throw new ApiError('A malicious finding needs a written justification.', 400)
      const reviewer = body.reviewerId ? await User.findOne({ id: String(body.reviewerId) }).lean() : null
      if (!reviewer || !canConfirmMaliciousFinding(reviewer.role) || reviewer.id === viewer.id) {
        throw new ApiError('A malicious finding must be confirmed by a different senior reviewer.', 400)
      }
      reviewerId = reviewer.id
    }

    complaint.investigation = {
      ...(complaint.investigation ?? { questions: [], actionsTaken: [] }),
      leadInvestigatorId: complaint.investigation?.leadInvestigatorId ?? viewer.id,
      findings,
      outcome,
      outcomeRecordedAt: nowIso(),
      outcomeRecordedById: viewer.id,
      outcomeJustification: justification,
      reviewerConfirmedById: reviewerId,
    }

    ctx.timeline('OUTCOME_RECORDED', `Outcome recorded: ${outcome.toLowerCase()}`, { detail: findings, actorId: viewer.id })
    complaint.status = 'RESOLVED'
    complaint.resolvedAt = nowIso()

    if (outcome === 'SUBSTANTIATED' || outcome === 'RESOLVED') {
      complaint.resolutionSummary = resolutionSummary ?? findings
      ctx.timeline('RESOLVED', 'Marked as resolved', { detail: 'Awaiting your confirmation that the issue is fixed.', actorId: viewer.id })
      ctx.notify(complaint.studentId, 'RESOLVED', 'Your complaint has been marked as resolved', `${complaint.reference} — please confirm whether this is resolved for you.`, { email: true })
    } else {
      complaint.resolutionSummary = findings
      ctx.notify(complaint.studentId, 'RESOLVED', 'An outcome has been recorded on your complaint', `${complaint.reference} — the investigation team has shared its findings.`, { email: true })
    }
    ctx.audit('complaint.outcome.recorded', `Recorded outcome: ${outcome}.${justification ? ` ${justification}` : ''}`, outcome === 'MALICIOUS')
    const where = complaint.block ? ` in ${BLOCK_LABELS[complaint.block]}` : ''
    for (const supporterId of complaint.supporters ?? []) {
      ctx.notify(
        supporterId,
        'RESOLVED',
        'A problem you reported has an outcome',
        `“${complaint.title}”${where}, which you also reported, has been marked as resolved. If it is still happening, please submit a new complaint.`,
        { email: true, link: false },
      )
    }
  })
}

export function closeComplaint(viewer, ref, body) {
  requireStaff(viewer, canCloseComplaint, 'Only staff can close a complaint.')
  const note = str(body.note, 'Note', { max: 1000, optional: true })
  return mutate(viewer, ref, (complaint, ctx) => {
    if (complaint.status === 'CLOSED') throw new ApiError('This complaint is already closed.', 409)
    /* The complainant must always be told what was decided before the record is closed. */
    if (complaint.status !== 'RESOLVED' || !complaint.investigation?.outcome || !complaint.resolutionSummary) {
      throw new ApiError('Record an outcome first, so the complainant is told what was decided, then close it.', 409)
    }
    complaint.status = 'CLOSED'
    complaint.closedAt = nowIso()
    ctx.timeline('CLOSED', 'Complaint closed', { detail: note, actorId: viewer.id })
    ctx.audit('complaint.closed', note ?? 'Complaint closed.')
    ctx.notify(
      complaint.studentId,
      'UPDATE',
      'Your complaint has been closed',
      `${complaint.reference} — the outcome stands. You can still ask for a further review from the complaint page if it is not resolved for you.`,
      { email: true },
    )
  })
}

/* -------------------------------------------------- complainant-side actions */

export function confirmResolution(viewer, ref, body) {
  const rating = body.rating === undefined || body.rating === null ? undefined : Number(body.rating)
  if (rating !== undefined && (!Number.isInteger(rating) || rating < 1 || rating > 5)) {
    throw new ApiError('Rating must be from 1 to 5.', 400)
  }
  return mutate(viewer, ref, async (complaint, ctx) => {
    requireComplainant(viewer, complaint)
    if (complaint.status !== 'RESOLVED') throw new ApiError('Only a resolved complaint can be confirmed.', 409)
    complaint.status = 'CLOSED'
    complaint.closedAt = nowIso()
    complaint.satisfactionRating = rating
    ctx.timeline('CLOSED', 'Complaint closed', { detail: 'You confirmed that this issue is resolved.', actorId: viewer.id })
    ctx.audit('complaint.closed', 'Complainant confirmed the resolution.')
    for (const id of await ctx.watchers()) {
      ctx.notify(id, 'UPDATE', 'A complainant confirmed a resolution', `${complaint.reference} was closed by the complainant.`)
    }
  })
}

export function requestReview(viewer, ref, body) {
  const reason = str(body.reason, 'Reason', { min: 10, max: 2000 })
  return mutate(viewer, ref, async (complaint, ctx) => {
    requireComplainant(viewer, complaint)
    const eligibility = reopenEligibility(complaint)
    if (!eligibility.allowed) throw new ApiError(eligibility.reason, 409)

    const at = nowIso()
    const handler = complaint.assignedToId
    complaint.appeal = { requestedAt: at, reason }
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
      at,
    })
    ctx.timeline('REOPENED', 'Further review requested', {
      detail: 'You told us this is not resolved, so the complaint has been reopened and passed to the Grievance Officer for a second look.',
      actorId: viewer.id,
    })
    ctx.audit('complaint.reopened', `Complainant requested a further review (${complaint.reopenCount} of 2).`)
    const watchers = new Set([...(await ctx.watchers()), handler].filter(Boolean))
    for (const id of watchers) {
      ctx.notify(
        id,
        'REOPENED',
        'A resolved complaint was reopened',
        `${complaint.reference} — the complainant says the outcome did not hold. It is now with the Grievance Officer.`,
        { email: true },
      )
    }
  })
}

export function answerQuestion(viewer, ref, body) {
  const questionId = str(body.questionId, 'Question', { max: 80 })
  const answer = str(body.answer, 'Answer', { min: 1, max: 5000 })
  return mutate(viewer, ref, (complaint, ctx) => {
    requireComplainant(viewer, complaint)
    const question = complaint.investigation?.questions?.find((entry) => entry.id === questionId)
    if (!question) throw new ApiError('That question is no longer open.', 404)
    question.answer = answer
    question.answeredAt = nowIso()
    ctx.timeline('INFO_PROVIDED', 'You answered a question from the team', { actorId: viewer.id })
  })
}

/* --------------------------------------------------------------- staff-side */

const blankInvestigation = (viewer) => ({
  startedAt: nowIso(), leadInvestigatorId: viewer.id, questions: [], actionsTaken: [],
})

export function addInvestigationAction(viewer, ref, body) {
  requireStaff(viewer, isStaff, 'Only staff can log investigation actions.')
  const action = str(body.action, 'Action', { min: 3, max: 1000 })
  return mutate(viewer, ref, (complaint, ctx) => {
    complaint.investigation = complaint.investigation ?? blankInvestigation(viewer)
    complaint.investigation.actionsTaken.push({ id: newId('act'), action, at: nowIso(), byId: viewer.id })
    ctx.audit('complaint.investigation.action', action)
  })
}

export function askQuestion(viewer, ref, body) {
  requireStaff(viewer, isStaff, 'Only staff can ask the complainant a question.')
  const question = str(body.question, 'Question', { min: 3, max: 2000 })
  return mutate(viewer, ref, (complaint, ctx) => {
    complaint.investigation = complaint.investigation ?? blankInvestigation(viewer)
    complaint.investigation.questions.push({ id: newId('q'), question, askedAt: nowIso() })
    complaint.messages.push({
      id: newId('msg'), authorId: viewer.id, authorRole: viewer.role, body: question, at: nowIso(), isInfoRequest: true,
    })
    complaint.status = 'ACTION_REQUIRED'
    markFirstResponse(complaint)
    ctx.timeline('INFO_REQUESTED', 'Additional information requested', { actorId: viewer.id })
    ctx.notify(complaint.studentId, 'INFO_REQUESTED', 'The investigation team requested more information', `${complaint.reference} — ${question.slice(0, 90)}`, { email: true })
    ctx.audit('complaint.info.requested', 'Asked the complainant a question.')
  })
}

/** A department officer hands a complaint up to the Grievance Officer. */
export function transferToGrievanceOfficer(viewer, ref, body) {
  const reason = str(body.reason, 'Reason', { min: 10, max: 1000 })
  return mutate(viewer, ref, (complaint, ctx) => {
    if (!canTransferComplaint(viewer, complaint)) {
      throw new ApiError('Only the department officer can transfer this complaint.', 403)
    }
    complaint.transfer = { at: nowIso(), byId: viewer.id, reason }
    complaint.assignedToId = GRIEVANCE_OFFICER_ID
    ctx.timeline('TRANSFERRED', 'Escalated to the Grievance Officer', {
      detail: 'The department officer has passed this complaint to the Grievance Officer.',
      actorId: viewer.id,
    })
    ctx.audit('complaint.transferred', `Transferred to the Grievance Officer. Reason: ${reason}`)
    const department = complaint.block ? BLOCK_LABELS[complaint.block] : 'a department'
    ctx.notify(GRIEVANCE_OFFICER_ID, 'ASSIGNED', 'A complaint was transferred to you', `${complaint.reference} from ${department}: ${reason}`, { email: true })
    ctx.notify(complaint.studentId, 'UPDATE', 'Your complaint was escalated', `${complaint.reference} is now with the Grievance Officer for further review.`, { email: true })
  })
}

/* ----------------------------------------------------------- "me too" */

/** Likely duplicates for someone writing a new complaint. Never identifies anyone. */
export async function similarComplaints(viewer, params = {}) {
  if (!isComplainant(viewer.role)) throw new ApiError('Only students and teachers file complaints.', 403)
  const block = oneOf(params.block, BLOCK_IDS, 'Block')
  const title = str(params.title, 'Title', { max: 150 })
  const typeLabel = str(params.typeLabel, 'Complaint type', { max: 60, optional: true })

  const since = new Date(Date.now() - ME_TOO_WINDOW_DAYS * 86_400_000).toISOString()
  const candidates = await Complaint.find(
    { block, privacy: 'NORMAL', status: { $nin: ['RESOLVED', 'CLOSED'] }, submittedAt: { $gte: since } },
    { reference: 1, title: 1, block: 1, typeLabel: 1, category: 1, privacy: 1, status: 1, submittedAt: 1, studentId: 1, supporters: 1 },
  ).lean()

  const matches = findSimilar(candidates, { block, typeLabel, title, viewerId: viewer.id })
  return {
    items: matches.map(({ complaint }) => ({
      reference: complaint.reference,
      title: complaint.title,
      typeLabel: complaint.typeLabel,
      status: complaint.status,
      submittedAt: complaint.submittedAt,
      reports: 1 + (complaint.supporters?.length ?? 0),
      supported: (complaint.supporters ?? []).includes(viewer.id),
    })),
  }
}

/** "This is my problem too": adds the viewer to an open facility complaint someone else filed. */
export async function supportComplaint(viewer, ref) {
  if (!isComplainant(viewer.role)) throw new ApiError('Only students and teachers can do that.', 403)
  const complaint = await Complaint.findOne({ reference: String(ref) })
  /* One answer for "no such complaint" and "not one you may join", so nothing is revealed. */
  if (!complaint || complaint.studentId === viewer.id || !isOpenForMeToo(complaint)) {
    throw new ApiError('That complaint is not open for others to join. Please submit your own.', 404)
  }

  const supporters = complaint.supporters ?? []
  if (!supporters.includes(viewer.id)) {
    complaint.supporters = [...supporters, viewer.id]
    const ctx = makeContext(viewer, complaint)
    const reports = complaint.supporters.length + 1
    ctx.timeline('NOTE_ADDED', 'Another person reported the same problem', {
      detail: `${reports} people are now affected.`,
      internal: true,
    })
    ctx.audit('complaint.supported', `Another person reported the same problem (${reports} affected).`)
    const handler = complaint.assignedToId ?? (await officerForBlock(complaint.block))?.id ?? GRIEVANCE_OFFICER_ID
    ctx.notify(handler, 'UPDATE', 'Another person reported the same problem', `${complaint.reference} — ${reports} people are now affected.`)
    complaint.updatedAt = nowIso()
    complaint.markModified('supporters')
    NESTED_PATHS.forEach((path) => complaint.markModified(path))
    await complaint.save()
    await ctx.flush()
  }
  return { reference: complaint.reference, reports: complaint.supporters.length + 1 }
}

/* ------------------------------------------------------------------- stats */

export async function getStudentStats(viewer) {
  const own = await Complaint.find(scopeFilter(viewer), { status: 1 }).lean()
  const count = (...statuses) => own.filter((c) => statuses.includes(c.status)).length
  return {
    total: own.length,
    underReview: count('SUBMITTED', 'UNDER_REVIEW'),
    inProgress: count('ASSIGNED', 'INVESTIGATION', 'ACTION_REQUIRED', 'REOPENED'),
    resolved: count('RESOLVED', 'CLOSED'),
    needsYourInput: count('ACTION_REQUIRED'),
  }
}

export async function getStaffStats(viewer) {
  const scoped = await Complaint.find(scopeFilter(viewer), {
    status: 1, dueAt: 1, priority: 1, resolvedAt: 1, submittedAt: 1, assignedToId: 1, assignedDepartmentId: 1,
  }).lean()
  const now = new Date()
  const endOfDay = new Date(now)
  endOfDay.setHours(23, 59, 59, 999)
  const weekAgo = new Date(now.getTime() - 7 * 24 * 3_600_000)
  const durations = scoped
    .filter((c) => c.resolvedAt)
    .map((c) => (new Date(c.resolvedAt).getTime() - new Date(c.submittedAt).getTime()) / 3_600_000)

  return {
    open: scoped.filter((c) => isOpen(c.status)).length,
    dueToday: scoped.filter((c) => c.dueAt && isOpen(c.status) && new Date(c.dueAt) >= now && new Date(c.dueAt) <= endOfDay).length,
    overdue: scoped.filter((c) => isOverdueNow(c)).length,
    highPriority: scoped.filter((c) => isOpen(c.status) && (c.priority === 'HIGH' || c.priority === 'CRITICAL')).length,
    resolvedThisWeek: scoped.filter((c) => c.resolvedAt && new Date(c.resolvedAt) >= weekAgo).length,
    avgResolutionHours: durations.length ? durations.reduce((sum, hours) => sum + hours, 0) / durations.length : 0,
    unassigned: scoped.filter((c) => !c.assignedDepartmentId && !c.assignedToId).length,
    myAssignments: scoped.filter((c) => c.assignedToId === viewer.id && isOpen(c.status)).length,
  }
}

export async function getDepartmentOverview(viewer) {
  if (!hasOversight(viewer.role)) throw new ApiError('Only the Grievance Officer can view every department.', 403)
  const all = await Complaint.find({}, { block: 1, status: 1, dueAt: 1, transfer: 1 }).lean()
  const officers = await User.find({ role: 'DEPARTMENT_OFFICER' }).lean()
  return BLOCK_IDS.map((block) => {
    const own = all.filter((c) => c.block === block)
    return {
      block,
      officerName: officers.find((officer) => officer.officerBlock === block)?.name,
      total: own.length,
      open: own.filter((c) => isOpen(c.status)).length,
      overdue: own.filter((c) => isOverdueNow(c)).length,
      resolved: own.filter((c) => c.status === 'RESOLVED' || c.status === 'CLOSED').length,
      transferred: own.filter((c) => c.transfer).length,
    }
  })
}

function countBy(values) {
  const counts = new Map()
  for (const { key, label } of values) {
    const existing = counts.get(key)
    if (existing) existing.count += 1
    else counts.set(key, { key, label, count: 1 })
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
}

/** Plain counts for the Grievance Officer's analytics page. Nothing identifies a complainant. */
export async function getAnalytics(viewer, params = {}) {
  if (!canViewAnalytics(viewer.role)) throw new ApiError('Analytics are available to the Grievance Officer only.', 403)

  const period = params.month ? monthPeriod(String(params.month)) : null
  if (params.month && !period) throw new ApiError('Month must look like 2026-11.', 400)

  const everything = await Complaint.find({}, {
    reference: 1, status: 1, category: 1, typeLabel: 1, block: 1, authorRole: 1, submittedAt: 1, resolvedAt: 1,
    closedAt: 1, dueAt: 1, transfer: 1, clockStartedAt: 1, firstRespondedAt: 1, firstResponseDueAt: 1,
    satisfactionRating: 1, reopenCount: 1, supporters: 1,
  }).lean()
  /* A monthly report counts the complaints submitted that month. */
  const all = period
    ? everything.filter((c) => new Date(c.submittedAt) >= period.start && new Date(c.submittedAt) < period.end)
    : everything
  const insights = computeInsights(everything, {
    blocks: BLOCK_IDS.map((id) => ({ id, label: BLOCK_LABELS[id] })),
    categoryLabel: (category) => CATEGORIES[category]?.label ?? category,
    openStatuses: Object.keys(STATUS).filter((status) => STATUS[status].open),
    period: period ? { start: period.start, end: period.end } : undefined,
  })
  const resolved = all.filter((c) => c.status === 'RESOLVED' || c.status === 'CLOSED')
  const durations = all
    .filter((c) => c.resolvedAt)
    .map((c) => (new Date(c.resolvedAt).getTime() - new Date(c.submittedAt).getTime()) / 3_600_000)

  const topIssues = countBy(
    all.map((c) => {
      const label = c.typeLabel ?? CATEGORIES[c.category]?.label ?? c.category
      return { key: label.toLowerCase(), label }
    }),
  ).slice(0, 5)

  const byDepartment = BLOCK_IDS.map((block) => ({
    key: block,
    label: BLOCK_LABELS[block],
    count: all.filter((c) => c.block === block).length,
  })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))

  const byStatus = Object.keys(STATUS)
    .map((status) => ({ key: status, label: STATUS[status].label, count: all.filter((c) => c.status === status).length }))
    .filter((entry) => entry.count > 0)

  const teachers = all.filter((c) => c.authorRole === 'TEACHER').length

  const perDay = Array.from({ length: 7 }, (_, index) => {
    const day = new Date()
    day.setHours(0, 0, 0, 0)
    day.setDate(day.getDate() - (6 - index))
    const next = new Date(day)
    next.setDate(next.getDate() + 1)
    return {
      key: day.toISOString(),
      label: day.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' }),
      count: all.filter((c) => {
        const submitted = new Date(c.submittedAt)
        return submitted >= day && submitted < next
      }).length,
    }
  })

  return {
    total: all.length,
    open: all.filter((c) => isOpen(c.status)).length,
    resolved: resolved.length,
    overdue: all.filter((c) => isOverdueNow(c)).length,
    transferred: all.filter((c) => c.transfer).length,
    resolutionRate: all.length === 0 ? 0 : Math.round((resolved.length / all.length) * 100),
    avgResolutionHours: durations.length ? durations.reduce((sum, hours) => sum + hours, 0) / durations.length : 0,
    topIssues,
    byDepartment,
    byStatus,
    bySubmitter: { students: all.length - teachers, teachers },
    perDay,
    insights,
    period: period ? { month: String(params.month), label: period.label } : undefined,
  }
}
