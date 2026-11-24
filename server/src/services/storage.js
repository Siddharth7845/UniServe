import crypto from 'node:crypto'

import { v2 as cloudinary } from 'cloudinary'

import { config, storageConfigured } from '../config.js'
import { ApiError } from '../lib/http.js'

if (storageConfigured) {
  cloudinary.config({
    cloud_name: config.cloudinary.cloudName,
    api_key: config.cloudinary.apiKey,
    api_secret: config.cloudinary.apiSecret,
    secure: true,
  })
}

export const MAX_FILE_BYTES = 10 * 1024 * 1024

/**
 * Identifies a file by its first bytes instead of trusting the browser's claim,
 * so a renamed .exe cannot pass as a photo. Returns null for anything else.
 */
export function sniff(buffer) {
  if (!buffer || buffer.length < 12) return null
  const startsWith = (...bytes) => bytes.every((byte, index) => buffer[index] === byte)

  if (startsWith(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) {
    return { mimeType: 'image/png', kind: 'image' }
  }
  if (startsWith(0xff, 0xd8, 0xff)) return { mimeType: 'image/jpeg', kind: 'image' }
  if (startsWith(0x47, 0x49, 0x46, 0x38)) return { mimeType: 'image/gif', kind: 'image' }
  if (
    startsWith(0x52, 0x49, 0x46, 0x46) &&
    buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50
  ) {
    return { mimeType: 'image/webp', kind: 'image' }
  }
  if (startsWith(0x25, 0x50, 0x44, 0x46, 0x2d)) return { mimeType: 'application/pdf', kind: 'pdf' }
  return null
}

/**
 * Stores a file privately. Files are uploaded with Cloudinary's
 * "authenticated" type, so they have no public address: the only way to open
 * one is a signed link that this API hands to someone who may see the complaint.
 */
export async function saveFile(buffer, kind) {
  if (!storageConfigured) {
    throw new ApiError('File storage is not set up on this server yet.', 503)
  }

  const id = crypto.randomBytes(12).toString('hex')
  const resourceType = kind === 'pdf' ? 'raw' : 'image'
  const options = {
    folder: 'uniserve',
    resource_type: resourceType,
    type: 'authenticated',
    public_id: resourceType === 'raw' ? `${id}.pdf` : id,
    overwrite: false,
  }

  const result = await new Promise((resolve, reject) => {
    cloudinary.uploader.upload_stream(options, (error, uploaded) => {
      if (error) reject(error)
      else resolve(uploaded)
    }).end(buffer)
  })

  return { publicId: result.public_id, resourceType }
}

/** A signed link for one stored file. Called only while building a permitted view. */
export function signedUrl(publicId, resourceType) {
  if (!storageConfigured || !publicId) return undefined
  return cloudinary.url(publicId, {
    resource_type: resourceType,
    type: 'authenticated',
    sign_url: true,
    secure: true,
  })
}

/** Turns a stored attachment into the shape the website expects, with a link. */
export function withUrl(attachment) {
  const { publicId, resourceType, ...rest } = attachment
  return { ...rest, url: signedUrl(publicId, resourceType) }
}
