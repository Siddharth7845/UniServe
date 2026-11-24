/**
 * Housekeeping that has to happen even when nobody opens a complaint:
 *
 *  1. Remind whoever is handling a complaint shortly before its deadline.
 *  2. When a department misses a deadline, pass the complaint up to the
 *     Grievance Officer automatically (and tell everyone involved).
 *  3. Close complaints that were resolved and then left unanswered by the
 *     complainant for a week. They can still ask for a review afterwards,
 *     within the reopening window.
 *
 * It runs every few minutes while the API is awake. On a host that sleeps
 * (Render's free plan), it catches up on the first run after waking.
 */
import {
  AUTO_CLOSE_AFTER_DAYS,
  DUE_SOON_HOURS,
  ESCALATION_WINDOW_HOURS,
  REOPEN_POLICY,
} from '../lib/deadlines.js'
import { BLOCK_LABELS } from '../lib/constants.js'
import { Complaint, NESTED_PATHS } from '../models/Complaint.js'
import { GRIEVANCE_OFFICER_ID, makeContext, officerForBlock } from './complaintService.js'

const HOUR = 3_600_000
const DAY = 24 * HOUR
const EVERY_MS = 10 * 60 * 1000

/** Statuses where the clock is on staff. Not "action required": that waits on the complainant. */
const STAFF_CLOCK = ['SUBMITTED', 'UNDER_REVIEW', 'ASSIGNED', 'INVESTIGATION', 'REOPENED']

/** Acts in the audit trail and on timelines as "the system", never as a person. */
const SYSTEM = { id: 'system', role: 'SYSTEM', name: 'UniServe' }

const formatDay = (iso) =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })

async function save(complaint, ctx) {
  complaint.updatedAt = new Date().toISOString()
  NESTED_PATHS.forEach((path) => complaint.markModified(path))
  await complaint.save()
  await ctx.flush()
}

/** Who should hear about a deadline: the handler, else the block's officer, else the Grievance Officer. */
async function handlerOf(complaint) {
  if (complaint.assignedToId) return complaint.assignedToId
  const officer = await officerForBlock(complaint.block)
  return officer?.id ?? GRIEVANCE_OFFICER_ID
}

/* ------------------------------------------------------------ 1. due soon */

async function remindDueSoon(now) {
  const soon = new Date(now + DUE_SOON_HOURS * HOUR).toISOString()
  const candidates = await Complaint.find({
    status: { $in: STAFF_CLOCK },
    dueAt: { $gt: new Date(now).toISOString(), $lte: soon },
  })
  let count = 0
  for (const complaint of candidates) {
    if (complaint.reminders?.dueSoonFor === complaint.dueAt) continue
    const ctx = makeContext(SYSTEM, complaint)
    const hours = Math.max(1, Math.round((new Date(complaint.dueAt).getTime() - now) / HOUR))
    ctx.notify(
      await handlerOf(complaint),
      'DUE_SOON',
      'A complaint is due soon',
      `${complaint.reference} — ${complaint.title}. The deadline is in about ${hours} hour${hours === 1 ? '' : 's'}.`,
      { email: true },
    )
    complaint.reminders = { ...(complaint.reminders ?? {}), dueSoonFor: complaint.dueAt }
    await save(complaint, ctx)
    count += 1
  }
  return count
}

/* -------------------------------------------------------- 2. missed deadline */

async function escalateOverdue(now) {
  const candidates = await Complaint.find({
    status: { $in: STAFF_CLOCK },
    dueAt: { $lte: new Date(now).toISOString() },
  })
  let count = 0
  for (const complaint of candidates) {
    if (complaint.reminders?.overdueFor === complaint.dueAt) continue
    const missed = complaint.dueAt
    const ctx = makeContext(SYSTEM, complaint)
    const withGrievanceOfficer = Boolean(complaint.transfer) || complaint.assignedToId === GRIEVANCE_OFFICER_ID

    if (withGrievanceOfficer) {
      /* Already at the top: remind once per missed deadline. */
      ctx.notify(
        GRIEVANCE_OFFICER_ID,
        'DUE_SOON',
        'A complaint is past its deadline',
        `${complaint.reference} — ${complaint.title}. The deadline passed on ${formatDay(missed)}.`,
        { email: true },
      )
      ctx.audit('complaint.deadline.missed', 'Deadline passed while with the Grievance Officer.')
    } else {
      const departmentOfficer = complaint.assignedToId ?? (await officerForBlock(complaint.block))?.id
      const department = complaint.block ? BLOCK_LABELS[complaint.block] : 'the department'
      complaint.transfer = {
        at: new Date(now).toISOString(),
        byId: SYSTEM.id,
        automatic: true,
        reason: `The response deadline (${formatDay(missed)}) passed without the expected update, so the complaint moved up automatically.`,
      }
      complaint.assignedToId = GRIEVANCE_OFFICER_ID
      complaint.dueAt = new Date(now + ESCALATION_WINDOW_HOURS * HOUR).toISOString()

      ctx.timeline('TRANSFERRED', 'Escalated to the Grievance Officer', {
        detail: 'The response deadline passed, so your complaint was passed to the Grievance Officer automatically.',
      })
      ctx.audit('complaint.transferred', `Missed deadline: moved from ${department} to the Grievance Officer automatically.`)
      ctx.notify(
        GRIEVANCE_OFFICER_ID,
        'ASSIGNED',
        'A complaint missed its deadline and was passed to you',
        `${complaint.reference} from ${department} — ${complaint.title}.`,
        { email: true },
      )
      ctx.notify(
        departmentOfficer,
        'UPDATE',
        'A complaint missed its deadline',
        `${complaint.reference} passed its deadline and is now with the Grievance Officer. You can still read it.`,
        { email: true },
      )
      ctx.notify(
        complaint.studentId,
        'UPDATE',
        'Your complaint was escalated',
        `${complaint.reference} did not get an update in time, so it is now with the Grievance Officer.`,
        { email: true },
      )
    }

    complaint.reminders = { ...(complaint.reminders ?? {}), overdueFor: missed }
    await save(complaint, ctx)
    count += 1
  }
  return count
}

/* ---------------------------------------------------------- 3. auto-close */

async function closeUnanswered(now) {
  const cutoff = new Date(now - AUTO_CLOSE_AFTER_DAYS * DAY).toISOString()
  const candidates = await Complaint.find({ status: 'RESOLVED', resolvedAt: { $lte: cutoff } })
  for (const complaint of candidates) {
    const ctx = makeContext(SYSTEM, complaint)
    const reviewUntil = new Date(new Date(complaint.resolvedAt).getTime() + REOPEN_POLICY.windowDays * DAY).toISOString()
    complaint.status = 'CLOSED'
    complaint.closedAt = new Date(now).toISOString()
    ctx.timeline('CLOSED', 'Closed automatically', {
      detail: `There was no reply within ${AUTO_CLOSE_AFTER_DAYS} days of the outcome. If it is not resolved for you, you can still ask for a further review until ${formatDay(reviewUntil)}.`,
    })
    ctx.audit('complaint.closed', `Closed automatically ${AUTO_CLOSE_AFTER_DAYS} days after the outcome with no reply.`)
    ctx.notify(
      complaint.studentId,
      'UPDATE',
      'Your complaint was closed',
      `${complaint.reference} was closed because there was no reply within ${AUTO_CLOSE_AFTER_DAYS} days of the outcome. You can still ask for a further review until ${formatDay(reviewUntil)}.`,
      { email: true },
    )
    await save(complaint, ctx)
  }
  return candidates.length
}

/* ---------------------------------------------------------------- running */

/** One pass over everything. Exported for tests and for a manual run. */
export async function runScheduledTasks(now = Date.now()) {
  const reminded = await remindDueSoon(now)
  const escalated = await escalateOverdue(now)
  const closed = await closeUnanswered(now)
  return { reminded, escalated, closed }
}

let running = false

async function tick() {
  if (running) return
  running = true
  try {
    const result = await runScheduledTasks()
    if (result.reminded || result.escalated || result.closed) {
      console.log(
        `Scheduler: ${result.reminded} reminder(s), ${result.escalated} escalation(s), ${result.closed} auto-close(s).`,
      )
    }
  } catch (error) {
    console.error('Scheduler run failed:', error?.message ?? error)
  } finally {
    running = false
  }
}

export function startScheduler() {
  void tick()
  const timer = setInterval(() => void tick(), EVERY_MS)
  timer.unref()
  return timer
}
