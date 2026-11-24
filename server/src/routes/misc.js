import { Router } from 'express'

import { ApiError, asyncHandler } from '../lib/http.js'
import { canViewAuditLogs, isComplainant, isStaff } from '../lib/permissions.js'
import { authenticate } from '../middleware/auth.js'
import { AuditLog, Notification } from '../models/misc.js'
import * as service from '../services/complaintService.js'

export const statsRouter = Router()
statsRouter.use(authenticate)

statsRouter.get('/student', asyncHandler(async (req, res) => {
  if (!isComplainant(req.user.role)) throw new ApiError('That page is for students and teachers.', 403)
  res.json(await service.getStudentStats(req.user))
}))

statsRouter.get('/staff', asyncHandler(async (req, res) => {
  if (!isStaff(req.user.role)) throw new ApiError('That page is for staff.', 403)
  res.json(await service.getStaffStats(req.user))
}))

statsRouter.get('/departments', asyncHandler(async (req, res) => {
  res.json({ rows: await service.getDepartmentOverview(req.user) })
}))

statsRouter.get('/analytics', asyncHandler(async (req, res) => {
  res.json(await service.getAnalytics(req.user, { month: req.query.month }))
}))

/* ----------------------------------------------------------- notifications */

export const notificationsRouter = Router()
notificationsRouter.use(authenticate)

notificationsRouter.get('/', asyncHandler(async (req, res) => {
  const items = await Notification.find({ userId: req.user.id }).sort({ at: -1 }).limit(200).lean()
  res.json({ items: items.map(({ _id, __v, ...rest }) => rest) })
}))

notificationsRouter.get('/unread-count', asyncHandler(async (req, res) => {
  res.json({ count: await Notification.countDocuments({ userId: req.user.id, read: false }) })
}))

notificationsRouter.post('/read-all', asyncHandler(async (req, res) => {
  await Notification.updateMany({ userId: req.user.id, read: false }, { read: true })
  res.json({ ok: true })
}))

notificationsRouter.post('/:id/read', asyncHandler(async (req, res) => {
  await Notification.updateOne({ id: String(req.params.id), userId: req.user.id }, { read: true })
  res.json({ ok: true })
}))

/* ---------------------------------------------------------------- audit log */

export const auditRouter = Router()
auditRouter.use(authenticate)

auditRouter.get('/', asyncHandler(async (req, res) => {
  if (!canViewAuditLogs(req.user.role)) throw new ApiError('You do not have access to the audit log.', 403)

  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1)
  const pageSize = Math.min(100, Math.max(1, Number.parseInt(req.query.pageSize, 10) || 25))
  const filter = {}
  if (req.query.actorRole && req.query.actorRole !== 'ALL') filter.actorRole = String(req.query.actorRole)
  if (req.query.sensitiveOnly === 'true' || req.query.sensitiveOnly === '1') filter.sensitive = true
  if (req.query.query) {
    const needle = String(req.query.query).trim().slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const pattern = new RegExp(needle, 'i')
    filter.$or = [{ action: pattern }, { entityRef: pattern }, { summary: pattern }]
  }

  const total = await AuditLog.countDocuments(filter)
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const safePage = Math.min(page, totalPages)
  const items = await AuditLog.find(filter).sort({ at: -1 }).skip((safePage - 1) * pageSize).limit(pageSize).lean()

  res.json({ items: items.map(({ _id, __v, ...rest }) => rest), total, page: safePage, pageSize, totalPages })
}))
