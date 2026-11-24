import { Router } from 'express'
import multer from 'multer'

import { ApiError, asyncHandler } from '../lib/http.js'
import { authenticate } from '../middleware/auth.js'
import { Upload } from '../models/misc.js'
import { newId } from '../services/complaintService.js'
import { MAX_FILE_BYTES, saveFile, sniff, withUrl } from '../services/storage.js'

export const uploadsRouter = Router()

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: 1 },
})

/**
 * Accepts one photo (PNG, JPEG, WebP, GIF) or PDF, up to 10 MB. The file type
 * is decided from the file's contents, not its name. The response is shaped
 * like a complaint attachment; the website passes its id when it submits the
 * complaint or message, and the file is then attached to that record.
 */
uploadsRouter.post(
  '/',
  authenticate,
  (req, res, next) => {
    upload.single('file')(req, res, (error) => {
      if (error?.code === 'LIMIT_FILE_SIZE') return next(new ApiError('That file is larger than 10 MB.', 413))
      next(error)
    })
  },
  asyncHandler(async (req, res) => {
    if (!req.file) throw new ApiError('Choose a file to upload.', 400)

    const detected = sniff(req.file.buffer)
    if (!detected) throw new ApiError('Only photos (PNG, JPEG, WebP, GIF) and PDF files can be uploaded.', 415)

    const stored = await saveFile(req.file.buffer, detected.kind)
    const record = await Upload.create({
      id: newId('att'),
      ownerId: req.user.id,
      filename: (req.file.originalname || 'file').replace(/[^\w.\- ()]/g, '_').slice(0, 120),
      mimeType: detected.mimeType,
      size: req.file.size,
      uploadedAt: new Date().toISOString(),
      publicId: stored.publicId,
      resourceType: stored.resourceType,
    })

    const { id, filename, mimeType, size, uploadedAt, publicId, resourceType } = record.toObject()
    res.status(201).json({
      attachment: withUrl({ id, filename, mimeType, size, uploadedAt, uploadedById: req.user.id, publicId, resourceType }),
    })
  }),
)
