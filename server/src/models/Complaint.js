import mongoose from 'mongoose'

const { Schema } = mongoose
const Mixed = Schema.Types.Mixed

/**
 * Mirrors the website's `Complaint` type. Dates are ISO strings (as on the
 * website) so they sort and compare the same way everywhere. The nested lists
 * are Mixed: they are always read and written whole by the service layer.
 */
const complaintSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    reference: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    description: { type: String, required: true },
    category: { type: String, required: true, index: true },
    block: { type: String, index: true },
    typeLabel: String,
    status: { type: String, required: true, index: true },
    priority: { type: String, required: true },
    privacy: { type: String, required: true },

    /** Author's user id. Never sent to anyone who may not see the identity. */
    studentId: { type: String, required: true, index: true },
    authorRole: { type: String, default: 'STUDENT' },

    submittedAt: { type: String, required: true, index: true },
    updatedAt: { type: String, required: true },
    incidentAt: String,
    location: String,
    involvedParties: String,
    hasHappenedBefore: Boolean,
    witnesses: String,

    assignedDepartmentId: String,
    assignedToId: { type: String, index: true },
    transfer: Mixed,
    dueAt: String,
    /** When the current deadline clock started: arrival, reassignment or reopening. */
    clockStartedAt: String,
    /** First thing staff did that the complainant can see, since the clock started. */
    firstRespondedAt: String,
    /** The first-response deadline when the clock started, kept for on-time reporting. */
    firstResponseDueAt: String,
    /** Other people who said "this is my problem too" (user ids). Views carry only a count. */
    supporters: { type: [String], default: [] },
    resolvedAt: String,
    closedAt: String,

    resolutionSummary: String,
    satisfactionRating: Number,
    appeal: Mixed,
    /** How many times the complainant has reopened it. */
    reopenCount: { type: Number, default: 0 },
    /** Scheduler bookkeeping: which deadline each reminder was already sent for. Never sent to clients. */
    reminders: { type: Mixed, default: {} },

    attachments: { type: [Mixed], default: [] },
    timeline: { type: [Mixed], default: [] },
    messages: { type: [Mixed], default: [] },
    internalNotes: { type: [Mixed], default: [] },
    investigation: Mixed,
  },
  { minimize: false },
)

/** Paths that hold nested data, marked modified on every save. */
export const NESTED_PATHS = [
  'attachments', 'timeline', 'messages', 'internalNotes', 'investigation', 'transfer', 'appeal', 'reminders',
]

export const Complaint = mongoose.models.Complaint || mongoose.model('Complaint', complaintSchema)
