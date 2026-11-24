import {
  canSeeIdentity,
  canSeeInternalNotes,
  canSeeRestrictedNotes,
  identityWithheldReason,
  isComplainant,
} from './permissions.js'

/** Past its due date and not yet resolved or closed. */
export function isOverdueNow(complaint, now = Date.now()) {
  if (!complaint.dueAt) return false
  if (complaint.status === 'CLOSED' || complaint.status === 'RESOLVED') return false
  return new Date(complaint.dueAt).getTime() < now
}

/** The fields of a user that may appear as a complainant's identity. */
function identityOf(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    studentId: user.studentId,
    programme: user.programme,
    year: user.year,
    initials: user.initials,
    phone: user.phone,
    course: user.course,
    branch: user.branch,
    section: user.section,
    batch: user.batch,
    employeeId: user.employeeId,
    designation: user.designation,
    department: user.department,
  }
}

/** Drops `undefined` so JSON stays tidy. */
const compact = (object) => JSON.parse(JSON.stringify(object))

/**
 * The only place a stored complaint becomes something a viewer may see. Every
 * privacy decision lives here, so no route can leak an identity or an internal
 * note by forgetting a check.
 *
 *  - `complaint`  plain object (use `.lean()` or `.toObject()`)
 *  - `viewer`     the signed-in user { id, role, officerBlock }
 *  - `author`     the user who filed the complaint (may be undefined)
 *  - `sign`       turns a stored attachment into one with a downloadable url
 */
export function toView(complaint, viewer, author, sign = (attachment) => attachment) {
  const owned = complaint.studentId === viewer.id
  const canSee = canSeeIdentity(viewer.role, complaint.privacy)

  let displayName
  if (isComplainant(viewer.role)) displayName = 'You'
  else if (canSee && author) displayName = author.name
  else if (complaint.privacy === 'ANONYMOUS') displayName = 'Anonymous complainant'
  else displayName = 'Confidential complainant'

  /* Complainants never receive internal notes; staff below the oversight tier
     never receive restricted ones. */
  let internalNotes = []
  if (canSeeInternalNotes(viewer.role)) {
    internalNotes = (complaint.internalNotes ?? []).filter(
      (note) => !note.restricted || canSeeRestrictedNotes(viewer.role),
    )
  }

  const timeline = (complaint.timeline ?? []).filter(
    (event) => !event.internal || canSeeInternalNotes(viewer.role),
  )

  /* An anonymous complainant's own messages are labelled, never attributed. */
  const messages = (complaint.messages ?? []).map((message) => {
    const withFiles = {
      ...message,
      attachments: message.attachments?.length ? message.attachments.map(sign) : undefined,
    }
    if (complaint.privacy !== 'ANONYMOUS' || !isComplainant(message.authorRole)) return withFiles
    return {
      ...withFiles,
      authorId: undefined,
      authorLabel: owned ? 'You (anonymous)' : 'Anonymous complainant',
    }
  })

  /* Anonymous means anonymous in the actor trail too. */
  const hideActor = (event) =>
    complaint.privacy === 'ANONYMOUS' && event.actorId === complaint.studentId
      ? { ...event, actorId: undefined }
      : event

  const { _id, __v, reminders: _reminders, supporters, ...rest } = complaint

  return compact({
    ...rest,
    /* The stored author id would unmask an anonymous complainant in the raw
       response, so only the author, or someone allowed to see identity, gets it. */
    studentId: owned || canSee ? complaint.studentId : '',
    attachments: (complaint.attachments ?? []).map(sign),
    timeline: timeline.map(hideActor),
    messages,
    internalNotes,
    isOverdue: isOverdueNow(complaint),
    supporterCount: supporters?.length || undefined,
    complainant: {
      role: author?.role ?? 'STUDENT',
      displayName,
      identity: canSee && author ? identityOf(author) : undefined,
      withheldReason: identityWithheldReason(viewer.role, complaint.privacy),
    },
  })
}

/** Every user id a view refers to, so the client can show names. */
export function referencedUserIds(view) {
  const ids = new Set()
  const add = (id) => id && ids.add(id)
  add(view.assignedToId)
  add(view.transfer?.byId)
  add(view.investigation?.leadInvestigatorId)
  add(view.investigation?.outcomeRecordedById)
  add(view.investigation?.reviewerConfirmedById)
  view.timeline?.forEach((event) => add(event.actorId))
  view.messages?.forEach((message) => add(message.authorId))
  view.internalNotes?.forEach((note) => add(note.authorId))
  view.investigation?.actionsTaken?.forEach((action) => add(action.byId))
  add(view.complainant?.identity?.id)
  return [...ids]
}
