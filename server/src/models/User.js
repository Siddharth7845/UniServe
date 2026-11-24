import crypto from 'node:crypto'

import mongoose from 'mongoose'

import { ROLES } from '../lib/constants.js'

const { Schema } = mongoose

const userSchema = new Schema(
  {
    /** Public id used everywhere in the API, e.g. "usr-1a2b3c" or "off-cse". */
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    role: { type: String, required: true, enum: ROLES },
    passwordHash: { type: String, required: true, select: false },
    /** Set on accounts given a shared starting password; cleared once the owner chooses their own. */
    mustChangePassword: { type: Boolean, default: false },
    /** True once the owner proved they receive mail at `email` (sign-up or reset code). */
    emailVerified: { type: Boolean, default: false },

    /** Officer logins only, e.g. "cse.officer". */
    username: { type: String, lowercase: true, trim: true },

    /* Students */
    studentId: String,
    programme: String,
    course: String,
    branch: String,
    year: Number,
    section: String,
    batch: String,
    hostelBlock: String,
    departmentId: String,

    /* Teachers */
    employeeId: String,
    designation: String,
    department: String,

    /* Everyone */
    phone: String,
    initials: String,
    /** Shown under the name for staff, e.g. "Administrative Officer, CSE". */
    title: String,
    /** Department officers: the one block they handle. */
    officerBlock: String,
  },
  { timestamps: true },
)

/* Unique only where the field exists, so students and teachers do not collide on null. */
const onlyStrings = (field) => ({ unique: true, partialFilterExpression: { [field]: { $type: 'string' } } })
userSchema.index({ studentId: 1 }, onlyStrings('studentId'))
userSchema.index({ employeeId: 1 }, onlyStrings('employeeId'))
userSchema.index({ username: 1 }, onlyStrings('username'))

export const newUserId = (prefix = 'usr') => `${prefix}-${crypto.randomBytes(5).toString('hex')}`

/** What the website is allowed to know about a user. Never the password hash. */
export function publicUser(user) {
  const source = typeof user.toObject === 'function' ? user.toObject() : user
  const {
    id, name, email, role, studentId, programme, course, branch, year, section, batch,
    hostelBlock, departmentId, employeeId, designation, department, phone,
    initials, title, officerBlock, mustChangePassword,
  } = source
  return JSON.parse(
    JSON.stringify({
      id, name, email, role, studentId, programme, course, branch, year, section, batch,
      hostelBlock, departmentId, employeeId, designation, department, phone,
      initials, title, officerBlock, mustChangePassword: mustChangePassword || undefined,
    }),
  )
}

export const User = mongoose.models.User || mongoose.model('User', userSchema)
