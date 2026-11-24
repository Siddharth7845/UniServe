import { USE_API } from '@/config'
import { api } from '@/services/http'
import type { Attachment } from '@/types'

/**
 * Turns a chosen file into an attachment.
 *
 * With the real backend the file is uploaded now, to private storage, and the
 * attachment carries the id the server will recognise when the complaint or
 * message is sent. In demo mode nothing is transmitted: the file is held in
 * the browser for this session only.
 */
export async function uploadFile(file: File, uploadedById: string): Promise<Attachment> {
  if (USE_API) {
    const form = new FormData()
    form.append('file', file)
    const { attachment } = await api<{ attachment: Attachment }>('POST', '/uploads', form)
    return attachment
  }

  return {
    id: `att-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    filename: file.name,
    mimeType: file.type || 'application/octet-stream',
    size: file.size,
    uploadedAt: new Date().toISOString(),
    uploadedById,
    url: URL.createObjectURL(file),
  }
}

/** Frees the browser memory held for a demo-mode file. Harmless for real uploads. */
export function releaseAttachment(attachment: Attachment): void {
  if (attachment.url?.startsWith('blob:')) URL.revokeObjectURL(attachment.url)
}
