import mongoose from 'mongoose'

const { Schema } = mongoose

const notificationSchema = new Schema({
  id: { type: String, required: true, unique: true },
  kind: String,
  title: String,
  body: String,
  at: { type: String, index: true },
  read: { type: Boolean, default: false },
  userId: { type: String, required: true, index: true },
  complaintId: String,
  complaintReference: String,
})

const auditSchema = new Schema({
  id: { type: String, required: true, unique: true },
  at: { type: String, index: true },
  actorId: String,
  actorRole: String,
  action: String,
  entity: String,
  entityRef: String,
  summary: String,
  sensitive: Boolean,
  ip: String,
})

/** A file that has been uploaded but not yet attached to a complaint or message. */
const uploadSchema = new Schema({
  id: { type: String, required: true, unique: true },
  ownerId: { type: String, required: true, index: true },
  filename: String,
  mimeType: String,
  size: Number,
  uploadedAt: String,
  publicId: String,
  resourceType: String,
  /** Uploads nobody attached are safe to delete after a day. */
  createdAt: { type: Date, default: Date.now, index: { expires: '2d' } },
})

/** A one-time email code, stored hashed. Removed automatically once it expires. */
const otpSchema = new Schema({
  email: { type: String, required: true },
  purpose: { type: String, required: true },
  codeHash: { type: String, required: true },
  attempts: { type: Number, default: 0 },
  sentAt: { type: Date, required: true },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
})
otpSchema.index({ email: 1, purpose: 1 }, { unique: true })

const counterSchema = new Schema({ _id: String, seq: { type: Number, default: 0 } })

export const Notification = mongoose.models.Notification || mongoose.model('Notification', notificationSchema)
export const AuditLog = mongoose.models.AuditLog || mongoose.model('AuditLog', auditSchema)
export const Upload = mongoose.models.Upload || mongoose.model('Upload', uploadSchema)
export const Counter = mongoose.models.Counter || mongoose.model('Counter', counterSchema)
export const Otp = mongoose.models.Otp || mongoose.model('Otp', otpSchema)
