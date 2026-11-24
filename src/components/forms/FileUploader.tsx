import { FileText, Image as ImageIcon, Paperclip, Trash2, UploadCloud } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import type { DragEvent } from 'react'

import { Button } from '@/components/ui/button'
import { USE_API } from '@/config'
import { releaseAttachment, uploadFile } from '@/services/uploads'
import { fileKind, formatBytes } from '@/lib/utils'
import { cn } from '@/lib/utils'
import type { Attachment } from '@/types'

/* The real server stores photos and PDFs only; the demo accepts a few more. */
const ACCEPTED = USE_API
  ? ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/pdf']
  : [
      'image/png',
      'image/jpeg',
      'image/webp',
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/plain',
    ]

const MAX_BYTES = 10 * 1024 * 1024
const MAX_FILES = 6

/**
 * Drag-and-drop uploader.
 *
 * With the real backend each file is uploaded to private storage as soon as it
 * is chosen. In demo mode nothing is transmitted: files are recorded as
 * attachment metadata and held in the browser for the session.
 */
export function FileUploader({
  attachments,
  onChange,
  uploadedById,
}: {
  attachments: Attachment[]
  onChange: (next: Attachment[]) => void
  uploadedById: string
}) {
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [rejected, setRejected] = useState<string[]>([])
  const [uploading, setUploading] = useState(false)

  const accept = async (files: FileList | null) => {
    if (!files || files.length === 0) return

    const problems: string[] = []
    const accepted: Attachment[] = []

    setUploading(true)
    for (const file of Array.from(files)) {
      if (attachments.length + accepted.length >= MAX_FILES) {
        problems.push(`${file.name} — you can attach up to ${MAX_FILES} files`)
        continue
      }
      if (file.size > MAX_BYTES) {
        problems.push(`${file.name} — larger than ${formatBytes(MAX_BYTES)}`)
        continue
      }
      if (file.type && !ACCEPTED.includes(file.type)) {
        problems.push(`${file.name} — this file type is not supported`)
        continue
      }
      try {
        accepted.push(await uploadFile(file, uploadedById))
      } catch (cause) {
        problems.push(
          `${file.name} — ${cause instanceof Error ? cause.message : 'the upload did not work'}`,
        )
      }
    }
    setUploading(false)

    setRejected(problems)
    if (accepted.length > 0) onChange([...attachments, ...accepted])
    if (inputRef.current) inputRef.current.value = ''
  }

  const onDrop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault()
    setDragging(false)
    void accept(event.dataTransfer.files)
  }

  const remove = (id: string) => {
    const going = attachments.find((attachment) => attachment.id === id)
    /* Release the blob the browser is holding open for a demo-mode file. */
    if (going) releaseAttachment(going)
    onChange(attachments.filter((attachment) => attachment.id !== id))
    setRejected([])
  }

  return (
    <div className="grid gap-3">
      <label
        htmlFor={inputId}
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => {
          setDragging(false)
        }}
        onDrop={onDrop}
        className={cn(
          'flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-6 py-9 text-center transition-colors duration-150',
          'focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand-600',
          dragging
            ? 'border-brand-600 bg-brand-50'
            : 'border-ink-300 bg-surface-sunken hover:border-ink-400 hover:bg-ink-50',
        )}
      >
        <span
          className={cn(
            'grid size-10 place-items-center rounded-xl transition-colors',
            dragging ? 'bg-brand-100 text-brand-700' : 'bg-ink-100 text-ink-500',
          )}
        >
          <UploadCloud className="size-5" aria-hidden="true" />
        </span>
        <span className="mt-3 text-[13.5px] font-medium text-ink-800">
          Drag files here, or <span className="text-brand-700 underline">browse</span>
        </span>
        <span className="mt-1 text-[12px] text-ink-500">
          Images, PDFs and documents · up to {formatBytes(MAX_BYTES)} each · {MAX_FILES} files max
        </span>
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          multiple
          accept={ACCEPTED.join(',')}
          className="sr-only"
          onChange={(event) => {
            void accept(event.target.files)
          }}
        />
      </label>

      {uploading ? (
        <p role="status" className="text-[12.5px] text-ink-500">
          Uploading…
        </p>
      ) : null}

      {rejected.length > 0 ? (
        <ul
          role="alert"
          className="grid gap-1 rounded-md border border-warning-200 bg-warning-50 px-3 py-2.5"
        >
          {rejected.map((problem) => (
            <li key={problem} className="text-[12.5px] leading-relaxed text-warning-700">
              {problem}
            </li>
          ))}
        </ul>
      ) : null}

      {attachments.length > 0 ? (
        <ul className="grid gap-2">
          {attachments.map((attachment) => {
            const isImage = attachment.mimeType.startsWith('image/')
            const Icon = isImage ? ImageIcon : FileText

            return (
              <li
                key={attachment.id}
                className="flex items-center gap-3 rounded-md border border-ink-200 bg-surface px-3 py-2.5"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-md bg-ink-100 text-ink-500">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  {attachment.url ? (
                    <a
                      href={attachment.url}
                      target="_blank"
                      rel="noreferrer"
                      className="block truncate rounded-xs text-[13px] font-medium text-ink-800 underline decoration-ink-300 underline-offset-2 hover:text-brand-700 hover:decoration-brand-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                    >
                      {attachment.filename}
                      <span className="sr-only"> — open in a new tab</span>
                    </a>
                  ) : (
                    <span className="block truncate text-[13px] font-medium text-ink-800">
                      {attachment.filename}
                    </span>
                  )}
                  <span className="block text-[11.5px] text-ink-400 tabular-nums">
                    {fileKind(attachment.mimeType, attachment.filename)} ·{' '}
                    {formatBytes(attachment.size)}
                  </span>
                </span>
                <Button
                  variant="ghost"
                  size="iconSm"
                  onClick={() => {
                    remove(attachment.id)
                  }}
                  className="text-ink-400 hover:text-danger-600"
                >
                  <Trash2 aria-hidden="true" />
                  <span className="sr-only">Remove {attachment.filename}</span>
                </Button>
              </li>
            )
          })}
        </ul>
      ) : null}
    </div>
  )
}

/** Read-only attachment list, used on review and detail screens. */
export function AttachmentList({ attachments }: { attachments: Attachment[] }) {
  if (attachments.length === 0) {
    return <p className="text-[12.5px] text-ink-400">No supporting files were attached.</p>
  }

  return (
    <ul className="flex flex-wrap gap-2">
      {attachments.map((attachment) => {
        const inner = (
          <>
            <Paperclip className="size-3.5 shrink-0 text-ink-400" aria-hidden="true" />
            <span className="max-w-[15rem] truncate text-[12.5px] text-ink-700">
              {attachment.filename}
            </span>
            <span className="text-[11px] text-ink-400 tabular-nums">
              {fileKind(attachment.mimeType, attachment.filename)} · {formatBytes(attachment.size)}
            </span>
          </>
        )

        /* Only files attached in this session can be opened; a seeded record
           carries metadata but no bytes, so it stays plain text. */
        return (
          <li key={attachment.id}>
            {attachment.url ? (
              <a
                href={attachment.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-md border border-ink-200 bg-surface-sunken px-2.5 py-1.5 transition-colors hover:border-brand-300 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
              >
                {inner}
                <span className="sr-only">— open in a new tab</span>
              </a>
            ) : (
              <span
                className="inline-flex items-center gap-2 rounded-md border border-ink-200 bg-surface-sunken px-2.5 py-1.5"
                title="This file was attached in an earlier session, so it cannot be opened here."
              >
                {inner}
              </span>
            )}
          </li>
        )
      })}
    </ul>
  )
}
