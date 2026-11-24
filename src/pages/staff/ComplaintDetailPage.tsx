import {
  ArrowUpRight,
  EyeOff,
  FileText,
  Info,
  MessageSquare,
  Paperclip,
  Printer,
  Send,
  Shield,
  Trash2,
  UserCheck,
  Gavel,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'

import {
  CategoryChip,
  ComplainantRoleBadge,
  DueBadge,
  OutcomeBadge,
  PriorityBadge,
  PrivacyBadge,
  StatusBadge,
} from '@/components/complaints/badges'
import { ComplaintStatusTimeline } from '@/components/complaints/ComplaintStatusTimeline'
import { ErrorState } from '@/components/common/ErrorState'
import { AttachmentList } from '@/components/forms/FileUploader'
import { PageHeader } from '@/components/layout/PageHeader'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card, CardContent, SectionLabel } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/input'
import { Field } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { LoadingRegion, Skeleton } from '@/components/ui/skeleton'
import { assignmentDepartments, departmentById, departmentName } from '@/data/departments'
import { assignableOfficers, staffMembers, userById } from '@/data/users'
import { useAsync } from '@/hooks/useAsync'
import { useCurrentUser } from '@/hooks/useAuth'
import {
  APP_NAME,
  BLOCK_META,
  COMPLAINT_STATUSES_STAFF,
  PRIORITY_META,
  OUTCOME_META,
  ROLE_META,
  REPLY_TEMPLATES,
  STATUS_META,
  fillTemplate,
} from '@/lib/constants'
import { dueShort, formatDateTime, relativeTime } from '@/lib/dates'
import {
  canActOnComplaint,
  canAssign,
  canChangePriority,
  canChangeStatus,
  canCloseComplaint,
  canConfirmMaliciousFinding,
  canRecordOutcome,
  canTransferComplaint,
} from '@/lib/permissions'
import { cn, formatBytes } from '@/lib/utils'
import { releaseAttachment, uploadFile } from '@/services/uploads'
import {
  addMessage,
  assignComplaint,
  changePriority,
  changeStatus,
  closeComplaint,
  getComplaint,
  recordOutcome,
  transferToGrievanceOfficer,
} from '@/services/complaints'
import { OUTCOMES, PRIORITIES } from '@/types'
import type { Attachment, ComplaintView, Outcome, Priority } from '@/types'

export function StaffComplaintDetailPage() {
  const user = useCurrentUser()
  const { reference = '' } = useParams()

  const result = useAsync(() => getComplaint(user, reference), [user.id, reference])
  const complaint = result.data

  useEffect(() => {
    document.title = complaint ? `${complaint.reference} · ${APP_NAME}` : `Complaint · ${APP_NAME}`
  }, [complaint])

  if (result.state === 'error') {
    return <ErrorState error={result.error} onRetry={result.reload} context="this complaint" />
  }

  if (result.isFirstLoad || !complaint) {
    return (
      <LoadingRegion label="Loading complaint" className="grid gap-5">
        <Skeleton className="h-6 w-[45%]" />
        <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
          <Skeleton className="h-72 rounded-lg" />
          <Skeleton className="h-72 rounded-lg" />
        </div>
      </LoadingRegion>
    )
  }

  const update = (next: ComplaintView) => {
    result.setData(next)
  }

  return (
    <div className="grid gap-5">
      <PageHeader
        crumbs={[{ label: 'Complaints', to: '/staff/complaints' }, { label: complaint.reference }]}
        title={complaint.title}
        description={`Submitted ${formatDateTime(complaint.submittedAt)} · updated ${relativeTime(
          complaint.updatedAt,
        )}`}
        actions={<ActionBar complaint={complaint} onUpdated={update} />}
      />

      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-[12.5px] text-ink-500 tabular-nums">
          {complaint.reference}
        </span>
        <ComplainantRoleBadge role={complaint.complainant.role} />
        <StatusBadge status={complaint.status} />
        <PriorityBadge priority={complaint.priority} />
        <PrivacyBadge privacy={complaint.privacy} showNormal />
        {/* Same rule as the queue: no countdown once nothing is owed. */}
        {complaint.status === 'RESOLVED' || complaint.status === 'CLOSED' ? null : (
          <DueBadge label={dueShort(complaint.dueAt)} overdue={complaint.isOverdue} size="md" />
        )}
        {complaint.investigation?.outcome ? (
          <OutcomeBadge outcome={complaint.investigation.outcome} />
        ) : null}
        {complaint.supporterCount ? (
          <span className="rounded-xs border border-ink-200 bg-surface px-2 py-0.5 text-[12px] font-medium text-ink-700">
            {complaint.supporterCount + 1} people affected
          </span>
        ) : null}
      </div>

      {complaint.transfer ? <TransferNotice complaint={complaint} /> : null}

      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <div className="grid min-w-0 gap-5">
          <ComplaintTab complaint={complaint} onUpdated={update} />
        </div>

        <div className="grid min-w-0 gap-5">
          <ComplainantCard complaint={complaint} />

          <Card>
            <CardContent className="pt-4">
              <SectionLabel className="mb-3">Assignment</SectionLabel>
              <dl className="grid gap-2.5">
                <Row label="Department">
                  {complaint.block ? BLOCK_META[complaint.block].label : 'Not routed'}
                </Row>
                <Row label="Location">{departmentName(complaint.assignedDepartmentId)}</Row>
                <Row label="Officer">
                  {complaint.assignedToId ? (
                    <span className="flex items-center gap-2">
                      <Avatar
                        initials={userById.get(complaint.assignedToId)?.initials ?? '??'}
                        size="xs"
                        tone="muted"
                      />
                      {userById.get(complaint.assignedToId)?.name}
                    </span>
                  ) : (
                    <span className="text-ink-400 italic">Unassigned</span>
                  )}
                </Row>
                <Row label="Deadline">
                  <span className={complaint.isOverdue ? 'font-medium text-danger-600' : undefined}>
                    {formatDateTime(complaint.dueAt)}
                  </span>
                </Row>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-4">
              <SectionLabel className="mb-4">Status</SectionLabel>
              <ComplaintStatusTimeline complaint={complaint} omit={['assigned', 'investigation']} />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-4">
              <SectionLabel className="mb-3">Full timeline</SectionLabel>
              <ol className="grid gap-3">
                {[...complaint.timeline].reverse().map((event) => (
                  <li key={event.id} className="flex gap-2.5">
                    <span
                      className={cn(
                        'mt-1.5 size-2 shrink-0 rounded-full',
                        event.internal ? 'bg-warning-500' : 'bg-ink-300',
                      )}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-[12.5px] leading-snug text-ink-800">
                        {event.label}
                        {event.internal ? (
                          <span className="ml-1.5 text-[10.5px] font-medium text-warning-700">
                            internal
                          </span>
                        ) : null}
                      </p>
                      <p className="mt-0.5 text-[11px] text-ink-400">
                        {event.actorId ? `${userById.get(event.actorId)?.name ?? 'System'} · ` : ''}
                        {relativeTime(event.at)}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[7.5rem_1fr] gap-2">
      <dt className="text-[12px] text-ink-400">{label}</dt>
      <dd className="text-[12.5px] text-ink-800">{children}</dd>
    </div>
  )
}

/* ------------------------------------------------------- complainant */

function ComplainantCard({ complaint }: { complaint: ComplaintView }) {
  const identity = complaint.complainant.identity

  return (
    <Card className={identity ? undefined : 'border-info-200 bg-info-50/40'}>
      <CardContent className="pt-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <SectionLabel>Complainant</SectionLabel>
          <ComplainantRoleBadge role={complaint.complainant.role} size="sm" />
        </div>

        {identity ? (
          <>
            <div className="flex items-center gap-2.5">
              <Avatar initials={identity.initials} size="md" />
              <div className="min-w-0">
                <p className="truncate text-[13.5px] font-medium text-ink-900">{identity.name}</p>
                <p className="truncate text-[12px] text-ink-500">{identity.email}</p>
              </div>
            </div>
            <dl className="mt-3 grid gap-2 border-t border-ink-100 pt-3">
              {complaint.complainant.role === 'TEACHER' ? (
                <>
                  <Row label="Employee ID">
                    <span className="font-mono tabular-nums">{identity.employeeId ?? '—'}</span>
                  </Row>
                  <Row label="Designation">{identity.designation ?? '—'}</Row>
                  <Row label="Department">{identity.department ?? '—'}</Row>
                </>
              ) : (
                <>
                  <Row label="Student ID">
                    <span className="font-mono tabular-nums">{identity.studentId}</span>
                  </Row>
                  <Row label="Programme">{identity.programme}</Row>
                  <Row label="Year">{identity.year ? `Year ${identity.year}` : '—'}</Row>
                </>
              )}
            </dl>
            {complaint.privacy === 'CONFIDENTIAL' ? (
              <p className="mt-3 flex gap-2 rounded-md border border-brand-200 bg-brand-50 px-2.5 py-2 text-[11.5px] leading-relaxed text-brand-700">
                <Shield className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                Confidential. Do not share this identity with the department or person named in the
                complaint. Every view of it is recorded in the audit log.
              </p>
            ) : null}
          </>
        ) : (
          <>
            <div className="flex items-center gap-2.5">
              <span className="grid size-8.5 shrink-0 place-items-center rounded-full bg-info-100 text-info-700">
                <EyeOff className="size-4" aria-hidden="true" />
              </span>
              <p className="text-[13.5px] font-medium text-ink-900">
                {complaint.complainant.displayName}
              </p>
            </div>
            <p className="mt-3 text-[12px] leading-relaxed text-ink-600">
              {complaint.complainant.withheldReason}
            </p>
            {complaint.privacy === 'ANONYMOUS' ? (
              <p className="mt-2.5 flex gap-2 rounded-md border border-info-200 bg-info-50 px-2.5 py-2 text-[11.5px] leading-relaxed text-info-700">
                <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                Investigate on the evidence, records and witness information available. You can put
                questions to the complainant through the complaint conversation.
              </p>
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  )
}

/* ------------------------------------------------------ complaint tab */

function ComplaintTab({
  complaint,
  onUpdated,
}: {
  complaint: ComplaintView
  onUpdated: (next: ComplaintView) => void
}) {
  const user = useCurrentUser()
  const [body, setBody] = useState('')
  const [isRequest, setIsRequest] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string>()
  const [pdfs, setPdfs] = useState<Attachment[]>([])
  const pdfInput = useRef<HTMLInputElement>(null)
  const who = complaint.complainant.role === 'TEACHER' ? 'teacher' : 'student'
  const canAct = canActOnComplaint(user, complaint)

  const [uploadingPdf, setUploadingPdf] = useState(false)

  const addPdfs = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    const accepted: Attachment[] = []
    const problems: string[] = []
    setUploadingPdf(true)
    for (const file of Array.from(files)) {
      const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
      if (!isPdf) {
        problems.push(`${file.name} is not a PDF`)
      } else if (file.size > 10 * 1024 * 1024) {
        problems.push(`${file.name} is larger than 10 MB`)
      } else if (pdfs.length + accepted.length >= 3) {
        problems.push('You can attach up to 3 PDFs per message')
      } else {
        try {
          accepted.push(await uploadFile(file, user.id))
        } catch (cause) {
          problems.push(
            `${file.name}: ${cause instanceof Error ? cause.message : 'the upload did not work'}`,
          )
        }
      }
    }
    setUploadingPdf(false)
    if (accepted.length > 0) setPdfs((current) => [...current, ...accepted])
    setError(problems.length > 0 ? problems.join('. ') + '.' : undefined)
    if (pdfInput.current) pdfInput.current.value = ''
  }

  const removePdf = (id: string) => {
    setPdfs((current) => {
      const going = current.find((item) => item.id === id)
      if (going) releaseAttachment(going)
      return current.filter((item) => item.id !== id)
    })
  }

  const send = async () => {
    if (body.trim().length < 3 && pdfs.length === 0) {
      setError('Write a message or attach a PDF before sending.')
      return
    }
    setSending(true)
    setError(undefined)
    try {
      const next = await addMessage(
        user,
        complaint.reference,
        body.trim() || 'Shared a document.',
        { isInfoRequest: isRequest, attachments: pdfs },
      )
      onUpdated(next)
      setBody('')
      setPdfs([])
      setIsRequest(false)
      toast.success(isRequest ? 'Information requested' : `Response sent to the ${who}`)
    } catch {
      toast.error('We couldn’t send that', {
        description: 'Please try again.',
      })
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="grid gap-5">
      <Card>
        <CardContent className="pt-4">
          <SectionLabel className="mb-3">What the student reported</SectionLabel>
          <p className="text-[13.5px] leading-relaxed break-words whitespace-pre-line text-ink-700">
            {complaint.description}
          </p>
          <dl className="mt-4 grid gap-3 border-t border-ink-100 pt-4 sm:grid-cols-2">
            {complaint.block ? (
              <div>
                <dt className="text-[11.5px] font-medium text-ink-400">Block</dt>
                <dd className="mt-0.5 text-[13px] text-ink-800">
                  {BLOCK_META[complaint.block].label}
                </dd>
              </div>
            ) : null}
            <div>
              <dt className="text-[11.5px] font-medium text-ink-400">
                {complaint.typeLabel ? 'Complaint type' : 'Category'}
              </dt>
              <dd className="mt-0.5">
                {complaint.typeLabel ? (
                  <span className="text-[13px] text-ink-800">{complaint.typeLabel}</span>
                ) : (
                  <CategoryChip category={complaint.category} />
                )}
              </dd>
            </div>
            <div>
              <dt className="text-[11.5px] font-medium text-ink-400">Location</dt>
              <dd className="mt-0.5 text-[13px] text-ink-800">
                {complaint.location ?? 'Not given'}
              </dd>
            </div>
            <div>
              <dt className="text-[11.5px] font-medium text-ink-400">Incident date</dt>
              <dd className="mt-0.5 text-[13px] text-ink-800">
                {formatDateTime(complaint.incidentAt)}
              </dd>
            </div>
            <div>
              <dt className="text-[11.5px] font-medium text-ink-400">Recurring</dt>
              <dd className="mt-0.5 text-[13px] text-ink-800">
                {complaint.hasHappenedBefore ? 'Yes, reported as recurring' : 'First occurrence'}
              </dd>
            </div>
            {complaint.involvedParties ? (
              <div className="sm:col-span-2">
                <dt className="text-[11.5px] font-medium text-ink-400">Who is involved</dt>
                <dd className="mt-0.5 text-[13px] text-ink-800">{complaint.involvedParties}</dd>
              </div>
            ) : null}
            <div className="sm:col-span-2">
              <dt className="text-[11.5px] font-medium text-ink-400">Witnesses</dt>
              <dd className="mt-0.5 text-[13px] text-ink-800">
                {complaint.witnesses === 'PREFER_NOT_TO_SAY'
                  ? 'Complainant preferred not to say'
                  : complaint.witnesses === 'YES'
                    ? 'Yes'
                    : complaint.witnesses === 'NO'
                      ? 'No'
                      : '—'}
              </dd>
            </div>
          </dl>

          <div className="mt-4 border-t border-ink-100 pt-4">
            <SectionLabel className="mb-2.5">Evidence supplied</SectionLabel>
            <AttachmentList attachments={complaint.attachments} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <SectionLabel>
              {complaint.complainant.role === 'TEACHER' ? 'Teacher' : 'Student'} conversation
            </SectionLabel>
            <span className="inline-flex items-center gap-1.5 rounded-xs border border-ink-200 bg-surface px-2 py-0.5 text-[12px] font-medium text-ink-700">
              <MessageSquare className="size-3" aria-hidden="true" />
              {complaint.complainant.role === 'TEACHER' ? 'Teacher' : 'Student'}
              -visible
            </span>
          </div>

          {complaint.messages.length === 0 ? (
            <p className="rounded-lg border border-dashed border-ink-200 bg-surface-sunken px-4 py-6 text-center text-[12.5px] text-ink-500">
              No messages yet. Your first response will be visible to the complainant.
            </p>
          ) : (
            <ol className="grid gap-3.5">
              {complaint.messages.map((message) => {
                const author = message.authorId ? userById.get(message.authorId) : undefined
                const fromStudent =
                  message.authorRole === 'STUDENT' || message.authorRole === 'TEACHER'

                return (
                  <li key={message.id} className="flex gap-2.5">
                    <Avatar
                      initials={fromStudent ? '··' : (author?.initials ?? '··')}
                      size="sm"
                      tone={fromStudent ? 'brand' : 'muted'}
                    />
                    <div
                      className={cn(
                        'min-w-0 flex-1 rounded-lg border px-3.5 py-2.5',
                        message.isInfoRequest
                          ? 'border-warning-200 bg-warning-50'
                          : fromStudent
                            ? 'border-brand-200 bg-brand-50/60'
                            : 'border-ink-200 bg-surface-sunken',
                      )}
                    >
                      <p className="text-[12px] font-semibold text-ink-800">
                        {fromStudent
                          ? (message.authorLabel ?? complaint.complainant.displayName)
                          : (author?.name ?? 'Staff')}
                        <span className="ml-1.5 font-normal text-ink-500">
                          {fromStudent ? 'Complainant' : (author?.title ?? '')}
                        </span>
                        <span className="ml-2 text-[11px] font-normal text-ink-400">
                          {relativeTime(message.at)}
                        </span>
                      </p>
                      <p className="mt-1.5 text-[13px] leading-relaxed break-words whitespace-pre-line text-ink-700">
                        {message.body}
                      </p>
                      {message.attachments && message.attachments.length > 0 ? (
                        <div className="mt-2">
                          <AttachmentList attachments={message.attachments} />
                        </div>
                      ) : null}
                    </div>
                  </li>
                )
              })}
            </ol>
          )}

          {!canAct ? (
            <p className="mt-4 rounded-lg border border-dashed border-ink-200 bg-surface-sunken px-4 py-3 text-[12.5px] text-ink-500">
              This complaint was transferred to the Grievance Officer. You can follow its progress
              here, but replies now come from them.
            </p>
          ) : (
            <div className="mt-4 rounded-lg border border-info-200 bg-info-50/50 p-3.5">
              <label
                htmlFor="staff-response"
                className="mb-1.5 flex items-center gap-2 text-[13px] font-medium text-info-700"
              >
                <MessageSquare className="size-3.5" aria-hidden="true" />
                {complaint.complainant.role === 'TEACHER' ? 'Teacher' : 'Student'}
                -visible response
              </label>
              <div className="mb-2">
                <Select
                  value=""
                  onValueChange={(id) => {
                    const template = REPLY_TEMPLATES.find((candidate) => candidate.id === id)
                    if (!template) return
                    setBody(fillTemplate(template, complaint.reference))
                    setIsRequest(Boolean(template.infoRequest))
                    setError(undefined)
                  }}
                >
                  <SelectTrigger
                    size="sm"
                    className="w-[14rem] bg-surface"
                    aria-label="Start from a reply template"
                  >
                    <SelectValue placeholder="Start from a template…" />
                  </SelectTrigger>
                  <SelectContent>
                    {REPLY_TEMPLATES.map((template) => (
                      <SelectItem key={template.id} value={template.id}>
                        {template.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Textarea
                id="staff-response"
                rows={3}
                value={body}
                onChange={(event) => {
                  setBody(event.target.value)
                  setError(undefined)
                }}
                placeholder="Write the update the complainant will read…"
                aria-invalid={error ? true : undefined}
                className="bg-surface"
              />
              {error ? (
                <p role="alert" className="mt-1.5 text-[12.5px] font-medium text-danger-600">
                  {error}
                </p>
              ) : null}
              <div className="mt-2.5">
                <input
                  ref={pdfInput}
                  type="file"
                  accept="application/pdf,.pdf"
                  multiple
                  className="sr-only"
                  id="staff-response-pdf"
                  onChange={(event) => {
                    void addPdfs(event.target.files)
                  }}
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  loading={uploadingPdf}
                  onClick={() => {
                    pdfInput.current?.click()
                  }}
                >
                  <Paperclip aria-hidden="true" />
                  Attach PDF
                </Button>
                <span className="ml-2 text-[11.5px] text-ink-500">
                  The {who} can open attached PDFs from their complaint page.
                </span>

                {pdfs.length > 0 ? (
                  <ul className="mt-2 grid gap-1.5">
                    {pdfs.map((pdf) => (
                      <li
                        key={pdf.id}
                        className="flex items-center gap-2.5 rounded-md border border-ink-200 bg-surface px-2.5 py-1.5"
                      >
                        <FileText className="size-4 shrink-0 text-ink-500" aria-hidden="true" />
                        <span className="min-w-0 flex-1 truncate text-[12.5px] text-ink-800">
                          {pdf.filename}
                        </span>
                        <span className="text-[11px] text-ink-400 tabular-nums">
                          {formatBytes(pdf.size)}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="iconSm"
                          onClick={() => {
                            removePdf(pdf.id)
                          }}
                          className="text-ink-400 hover:text-danger-600"
                        >
                          <Trash2 aria-hidden="true" />
                          <span className="sr-only">Remove {pdf.filename}</span>
                        </Button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3">
                <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-ink-700">
                  <Checkbox
                    checked={isRequest}
                    onCheckedChange={(checked) => {
                      setIsRequest(checked === true)
                    }}
                  />
                  Mark as an information request
                </label>
                <Button
                  variant="primary"
                  size="sm"
                  loading={sending}
                  onClick={() => {
                    void send()
                  }}
                >
                  <Send aria-hidden="true" />
                  {isRequest ? 'Request information' : 'Send response'}
                </Button>
              </div>
              <p className="mt-2 text-[11px] text-ink-500">
                Marking it as a request moves the complaint to “action required” and pauses the
                clock on your side until the student replies.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

/* --------------------------------------------------------- action bar */

function ActionBar({
  complaint,
  onUpdated,
}: {
  complaint: ComplaintView
  onUpdated: (next: ComplaintView) => void
}) {
  const user = useCurrentUser()
  const [assignOpen, setAssignOpen] = useState(false)
  const [closeOpen, setCloseOpen] = useState(false)
  const [outcomeOpen, setOutcomeOpen] = useState(false)
  const [transferOpen, setTransferOpen] = useState(false)
  const canAct = canActOnComplaint(user, complaint)

  const setStatus = async (status: string) => {
    const next = await changeStatus(user, complaint.reference, status as ComplaintView['status'])
    onUpdated(next)
    toast.success(`Status changed to ${STATUS_META[next.status].label.toLowerCase()}`)
  }

  const setPriorityValue = async (priority: Priority) => {
    const next = await changePriority(user, complaint.reference, priority)
    onUpdated(next)
    toast.success(`Priority set to ${PRIORITY_META[priority].label.toLowerCase()}`)
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {canAct &&
        canChangeStatus(user.role) &&
        complaint.status !== 'RESOLVED' &&
        complaint.status !== 'CLOSED' ? (
          <Select value={complaint.status} onValueChange={(next) => void setStatus(next)}>
            <SelectTrigger size="sm" className="w-[11rem]" aria-label="Change status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {COMPLAINT_STATUSES_STAFF.map((status) => (
                <SelectItem key={status} value={status}>
                  {STATUS_META[status].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}

        {canAct && canChangePriority(user.role) ? (
          <Select
            value={complaint.priority}
            onValueChange={(next) => void setPriorityValue(next as Priority)}
          >
            <SelectTrigger size="sm" className="w-[8.5rem]" aria-label="Change priority">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PRIORITIES.map((priority) => (
                <SelectItem key={priority} value={priority}>
                  {PRIORITY_META[priority].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}

        {canAct && canAssign(user.role) ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setAssignOpen(true)
            }}
          >
            <UserCheck aria-hidden="true" />
            {complaint.assignedDepartmentId ? 'Reassign' : 'Assign'}
          </Button>
        ) : null}

        <Button asChild variant="secondary" size="sm">
          <Link to={`/staff/complaints/${complaint.reference}/print`}>
            <Printer aria-hidden="true" />
            Print / PDF
          </Link>
        </Button>

        {canTransferComplaint(user, complaint) ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setTransferOpen(true)
            }}
          >
            <ArrowUpRight aria-hidden="true" />
            Transfer to Grievance Officer
          </Button>
        ) : null}

        {/* The way to resolve a complaint: an outcome with findings the complainant can read. */}
        {canAct &&
        canRecordOutcome(user.role) &&
        complaint.status !== 'RESOLVED' &&
        complaint.status !== 'CLOSED' ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setOutcomeOpen(true)
            }}
          >
            <Gavel aria-hidden="true" />
            Record outcome
          </Button>
        ) : null}

        {/* Closing needs a recorded outcome, so the complainant always learns what was decided. */}
        {canAct && canCloseComplaint(user.role) && complaint.status === 'RESOLVED' ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setCloseOpen(true)
            }}
          >
            Close
          </Button>
        ) : null}
      </div>

      <AssignDialog
        complaint={complaint}
        open={assignOpen}
        onOpenChange={setAssignOpen}
        onUpdated={onUpdated}
      />
      <CloseDialog
        complaint={complaint}
        open={closeOpen}
        onOpenChange={setCloseOpen}
        onUpdated={onUpdated}
      />
      <OutcomeDialog
        complaint={complaint}
        open={outcomeOpen}
        onOpenChange={setOutcomeOpen}
        onUpdated={onUpdated}
      />
      <TransferDialog
        complaint={complaint}
        open={transferOpen}
        onOpenChange={setTransferOpen}
        onUpdated={onUpdated}
      />
    </>
  )
}

/* ------------------------------------------------------------ dialogs */

function AssignDialog({
  complaint,
  open,
  onOpenChange,
  onUpdated,
}: {
  complaint: ComplaintView
  open: boolean
  onOpenChange: (open: boolean) => void
  onUpdated: (next: ComplaintView) => void
}) {
  const user = useCurrentUser()
  const [department, setDepartment] = useState(
    complaint.assignedDepartmentId ?? assignmentDepartments[0].id,
  )
  const [officer, setOfficer] = useState(complaint.assignedToId ?? '')
  const [busy, setBusy] = useState(false)

  const officers = assignableOfficers.filter(
    (candidate) => candidate.departmentId === department || candidate.role === 'ADMINISTRATOR',
  )
  const sla = departmentById.get(department)?.firstResponseSla ?? 48

  const submit = async () => {
    setBusy(true)
    try {
      const next = await assignComplaint(
        user,
        complaint.reference,
        department,
        officer || undefined,
      )
      onUpdated(next)
      onOpenChange(false)
      toast.success('Complaint assigned', {
        description: `${departmentName(department)} · first response due in ${sla}h`,
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Assign this complaint</DialogTitle>
          <DialogDescription>
            The student is told which department is handling it. Assigning resets the response
            deadline to that department’s window.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="grid gap-4">
          <Field label="Department" htmlFor="assign-department">
            <Select
              value={department}
              onValueChange={(next) => {
                setDepartment(next)
                setOfficer('')
              }}
            >
              <SelectTrigger id="assign-department">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {assignmentDepartments.map((dept) => (
                  <SelectItem key={dept.id} value={dept.id}>
                    {dept.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <Field
            label="Officer"
            htmlFor="assign-officer"
            hint="Leave unset to let the department allocate it internally."
            optional
          >
            <Select value={officer} onValueChange={setOfficer}>
              <SelectTrigger id="assign-officer">
                <SelectValue placeholder="No specific officer" />
              </SelectTrigger>
              <SelectContent>
                {officers.map((candidate) => (
                  <SelectItem key={candidate.id} value={candidate.id}>
                    {candidate.name} — {ROLE_META[candidate.role].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <p className="rounded-md border border-info-200 bg-info-50 px-3 py-2.5 text-[12px] leading-relaxed text-info-700">
            First response deadline will be set to {sla} hours from now.
            {complaint.privacy !== 'NORMAL'
              ? ' The complainant’s identity stays protected under the privacy mode they chose.'
              : ''}
          </p>
        </DialogBody>
        <DialogFooter>
          <Button
            variant="ghost"
            onClick={() => {
              onOpenChange(false)
            }}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            loading={busy}
            onClick={() => {
              void submit()
            }}
          >
            Assign complaint
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function OutcomeDialog({
  complaint,
  open,
  onOpenChange,
  onUpdated,
}: {
  complaint: ComplaintView
  open: boolean
  onOpenChange: (open: boolean) => void
  onUpdated: (next: ComplaintView) => void
}) {
  const user = useCurrentUser()
  const [outcome, setOutcome] = useState<Outcome | ''>('')
  const [findings, setFindings] = useState('')
  const [justification, setJustification] = useState('')
  const [reviewerId, setReviewerId] = useState('')
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)

  const meta = outcome ? OUTCOME_META[outcome] : undefined
  /* A malicious finding needs a different senior person to confirm it. */
  const reviewers = staffMembers.filter(
    (member) => member.id !== user.id && canConfirmMaliciousFinding(member.role),
  )

  const reset = () => {
    setOutcome('')
    setFindings('')
    setJustification('')
    setReviewerId('')
    setError(undefined)
  }

  const submit = async () => {
    setError(undefined)
    if (!outcome) {
      setError('Choose an outcome.')
      return
    }
    if (findings.trim().length < 10) {
      setError('Write what was found or done, in at least a sentence. The complainant reads this.')
      return
    }
    if (meta?.requiresJustification && !justification.trim()) {
      setError('A malicious finding needs a written justification.')
      return
    }
    if (meta?.requiresReviewer && !reviewerId) {
      setError('Choose the senior reviewer who confirmed this finding.')
      return
    }
    setBusy(true)
    try {
      const next = await recordOutcome(user, complaint.reference, outcome, {
        findings: findings.trim(),
        justification: justification.trim() || undefined,
        reviewerId: reviewerId || undefined,
      })
      onUpdated(next)
      onOpenChange(false)
      reset()
      toast.success('Outcome recorded', {
        description: 'The complainant has been told and can confirm it or ask for a review.',
      })
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Could not record the outcome. Please try again.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset()
        onOpenChange(next)
      }}
    >
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Record the outcome</DialogTitle>
          <DialogDescription>
            This marks the complaint as resolved. The complainant sees the outcome and your
            findings, and can confirm it or ask for a review.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="grid gap-4">
          <Field label="Outcome" htmlFor="outcome-kind">
            <Select
              value={outcome}
              onValueChange={(next) => {
                setOutcome(next as Outcome)
                setError(undefined)
              }}
            >
              <SelectTrigger id="outcome-kind">
                <SelectValue placeholder="Choose an outcome" />
              </SelectTrigger>
              <SelectContent>
                {OUTCOMES.map((value) => (
                  <SelectItem key={value} value={value}>
                    {OUTCOME_META[value].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          {meta ? (
            <p className="-mt-2 text-[12.5px] leading-relaxed text-ink-600">{meta.description}</p>
          ) : null}

          <Field label="Findings" htmlFor="outcome-findings" hint="Shown to the complainant.">
            <Textarea
              id="outcome-findings"
              rows={4}
              value={findings}
              onChange={(event) => {
                setFindings(event.target.value)
                setError(undefined)
              }}
              placeholder="What was found, and what was done about it."
            />
          </Field>

          {meta?.requiresJustification ? (
            <Field
              label="Justification"
              htmlFor="outcome-justification"
              hint="Recorded in the audit log."
            >
              <Textarea
                id="outcome-justification"
                rows={3}
                value={justification}
                onChange={(event) => {
                  setJustification(event.target.value)
                  setError(undefined)
                }}
              />
            </Field>
          ) : null}

          {meta?.requiresReviewer ? (
            <Field label="Confirmed by" htmlFor="outcome-reviewer">
              <Select
                value={reviewerId}
                onValueChange={(next) => {
                  setReviewerId(next)
                  setError(undefined)
                }}
              >
                <SelectTrigger id="outcome-reviewer">
                  <SelectValue
                    placeholder={
                      reviewers.length ? 'Choose a senior reviewer' : 'No other senior reviewer'
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {reviewers.map((member) => (
                    <SelectItem key={member.id} value={member.id}>
                      {member.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          ) : null}

          {error ? (
            <p
              role="alert"
              className="rounded-md border border-danger-200 bg-danger-50 px-3 py-2 text-[12.5px] leading-relaxed text-danger-700"
            >
              {error}
            </p>
          ) : null}
        </DialogBody>
        <DialogFooter>
          <Button
            variant="ghost"
            onClick={() => {
              onOpenChange(false)
              reset()
            }}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            loading={busy}
            onClick={() => {
              void submit()
            }}
          >
            Record outcome
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function CloseDialog({
  complaint,
  open,
  onOpenChange,
  onUpdated,
}: {
  complaint: ComplaintView
  open: boolean
  onOpenChange: (open: boolean) => void
  onUpdated: (next: ComplaintView) => void
}) {
  const user = useCurrentUser()
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    setBusy(true)
    try {
      const next = await closeComplaint(user, complaint.reference, note || undefined)
      onUpdated(next)
      onOpenChange(false)
      toast.success('Complaint closed')
    } catch (cause) {
      toast.error('Could not close the complaint', {
        description: cause instanceof Error ? cause.message : 'Please try again.',
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Close this complaint</DialogTitle>
          <DialogDescription>
            The outcome you recorded stands and the complainant is told the complaint is closed.
            They keep the full record and can still ask for a review within 14 days of the outcome.
            Unanswered resolved complaints also close by themselves after 7 days.
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <Field label="Closing note" htmlFor="close-note" optional>
            <Textarea
              id="close-note"
              rows={3}
              value={note}
              onChange={(event) => {
                setNote(event.target.value)
              }}
              placeholder="Recorded on the timeline."
            />
          </Field>
        </DialogBody>
        <DialogFooter>
          <Button
            variant="ghost"
            onClick={() => {
              onOpenChange(false)
            }}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            loading={busy}
            onClick={() => {
              void submit()
            }}
          >
            Close complaint
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* ------------------------------------------------------------ transfer */

function TransferNotice({ complaint }: { complaint: ComplaintView }) {
  const transfer = complaint.transfer
  if (!transfer) return null
  const by = userById.get(transfer.byId)

  return (
    <div className="flex gap-3 rounded-lg border border-ink-300 bg-surface-sunken px-4 py-3">
      <ArrowUpRight className="mt-0.5 size-4 shrink-0 text-ink-600" aria-hidden="true" />
      <div className="min-w-0 text-[13px] leading-relaxed text-ink-700">
        <p className="font-medium text-ink-900">
          {transfer.automatic ? 'Escalated automatically' : 'Transferred to the Grievance Officer'}
        </p>
        <p className="mt-0.5">
          {transfer.automatic
            ? `It missed its deadline${complaint.block ? ` in ${BLOCK_META[complaint.block].label}` : ''}, so it moved to the Grievance Officer on ${formatDateTime(transfer.at)}.`
            : `${by?.name ?? 'The department officer'}${complaint.block ? ` (${BLOCK_META[complaint.block].label})` : ''} passed this complaint up on ${formatDateTime(transfer.at)}.`}
        </p>
        <p className="mt-1 whitespace-pre-line text-ink-600">
          <span className="font-medium text-ink-800">Reason: </span>
          {transfer.reason}
        </p>
      </div>
    </div>
  )
}

function TransferDialog({
  complaint,
  open,
  onOpenChange,
  onUpdated,
}: {
  complaint: ComplaintView
  open: boolean
  onOpenChange: (open: boolean) => void
  onUpdated: (next: ComplaintView) => void
}) {
  const user = useCurrentUser()
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    if (reason.trim().length < 10) {
      setError('Please give a reason of at least 10 characters.')
      return
    }
    setBusy(true)
    setError(undefined)
    try {
      const next = await transferToGrievanceOfficer(user, complaint.reference, reason)
      onUpdated(next)
      onOpenChange(false)
      setReason('')
      toast.success('Transferred to the Grievance Officer')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'We could not transfer this complaint.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Transfer to the Grievance Officer</DialogTitle>
          <DialogDescription>
            The Grievance Officer takes over this complaint. You keep read-only access so you can
            follow its progress, and the complainant is told it has been escalated.
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <Field label="Why is it being transferred?" htmlFor="transfer-reason" error={error}>
            <Textarea
              id="transfer-reason"
              rows={4}
              value={reason}
              onChange={(event) => {
                setReason(event.target.value)
                setError(undefined)
              }}
              placeholder="For example: involves senior faculty, needs action across departments…"
            />
          </Field>
        </DialogBody>
        <DialogFooter>
          <Button
            variant="ghost"
            onClick={() => {
              onOpenChange(false)
            }}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            loading={busy}
            onClick={() => {
              void submit()
            }}
          >
            Transfer complaint
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
