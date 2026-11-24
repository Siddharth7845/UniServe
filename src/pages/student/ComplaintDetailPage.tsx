import {
  CheckCircle2,
  Clock,
  Info,
  MessageSquareReply,
  RotateCcw,
  Send,
  ShieldCheck,
  Star,
  UserCheck,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import { toast } from 'sonner'

import {
  CategoryChip,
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
import { Textarea } from '@/components/ui/input'
import { LoadingRegion, Skeleton } from '@/components/ui/skeleton'
import { departmentName } from '@/data/departments'
import { userById } from '@/data/users'
import { useAsync } from '@/hooks/useAsync'
import { useCurrentUser } from '@/hooks/useAuth'
import { APP_NAME, BLOCK_META, COPY, PRIVACY_META, ROLE_META, STATUS_META } from '@/lib/constants'
import { dueLabel, formatDate, formatDateTime, isOverdue, relativeTime } from '@/lib/dates'
import { AUTO_CLOSE_AFTER_DAYS, REOPEN_POLICY, reopenEligibility } from '@/lib/deadlines'
import { cn } from '@/lib/utils'
import { ApiError } from '@/services/client'
import {
  addMessage,
  confirmResolution,
  getComplaint,
  requestReview,
} from '@/services/complaints'
import type { ComplaintView, Message } from '@/types'

export function StudentComplaintDetailPage() {
  const user = useCurrentUser()
  const { reference = '' } = useParams()

  const result = useAsync(() => getComplaint(user, reference), [user.id, reference])
  const complaint = result.data

  useEffect(() => {
    document.title = complaint ? `${complaint.reference} · ${APP_NAME}` : `Complaint · ${APP_NAME}`
  }, [complaint])

  if (result.state === 'error') {
    return (
      <div className="mx-auto max-w-3xl">
        <ErrorState error={result.error} onRetry={result.reload} context="this complaint" />
      </div>
    )
  }

  if (result.isFirstLoad || !complaint) {
    return <DetailSkeleton />
  }

  return (
    <div className="grid gap-6">
      <PageHeader
        crumbs={[
          { label: 'My complaints', to: '/student/complaints' },
          { label: complaint.reference },
        ]}
        title={complaint.title}
        description={`Submitted ${formatDate(complaint.submittedAt)} · last updated ${relativeTime(
          complaint.updatedAt,
        )}`}
      />

      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-[12.5px] text-ink-500 tabular-nums">
          {complaint.reference}
        </span>
        <StatusBadge status={complaint.status} />
        <PriorityBadge priority={complaint.priority} />
        <PrivacyBadge privacy={complaint.privacy} showNormal />
        {complaint.investigation?.outcome ? (
          <OutcomeBadge outcome={complaint.investigation.outcome} />
        ) : null}
      </div>

      {/* Resolution decision sits above everything else — it is the one thing
          the student must act on when a complaint comes back resolved. */}
      {complaint.status === 'RESOLVED' ||
      (complaint.status === 'CLOSED' && reopenEligibility(complaint).allowed) ? (
        <ResolutionDecision
          complaint={complaint}
          onUpdated={(next) => {
            result.setData(next)
          }}
        />
      ) : null}

      {complaint.status === 'ACTION_REQUIRED' ? (
        <div
          role="status"
          className="flex flex-wrap items-start gap-3 rounded-lg border border-warning-200 bg-warning-50 px-4 py-3.5"
        >
          <MessageSquareReply
            className="mt-0.5 size-4 shrink-0 text-warning-600"
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px] font-semibold text-warning-700">
              The team is waiting on you
            </p>
            <p className="mt-0.5 text-[12.5px] leading-relaxed text-warning-700/90">
              Read the latest message below and reply with what they asked for. Work resumes as soon
              as you do.
            </p>
          </div>
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[1.55fr_1fr]">
        {/* ------------------------------------------------ main column */}
        <div className="grid min-w-0 gap-5">
          <Card>
            <CardContent className="pt-4">
              <SectionLabel className="mb-3">Complaint details</SectionLabel>
              <p className="text-[13.5px] leading-relaxed break-words whitespace-pre-line text-ink-700">
                {complaint.description}
              </p>

              <dl className="mt-4 grid gap-3 border-t border-ink-100 pt-4 sm:grid-cols-2">
                {complaint.block ? (
                  <Detail label="Block">{BLOCK_META[complaint.block].label}</Detail>
                ) : null}
                <Detail label={complaint.typeLabel ? 'Complaint type' : 'Category'}>
                  {complaint.typeLabel ?? <CategoryChip category={complaint.category} />}
                </Detail>
                <Detail label="Where it happened">{complaint.location ?? 'Not given'}</Detail>
                <Detail label="When it happened">{formatDate(complaint.incidentAt)}</Detail>
                <Detail label="Submitted">{formatDateTime(complaint.submittedAt)}</Detail>
                {complaint.involvedParties ? (
                  <Detail label="Who is involved">{complaint.involvedParties}</Detail>
                ) : null}
                {complaint.hasHappenedBefore !== undefined ? (
                  <Detail label="Happened before">
                    {complaint.hasHappenedBefore ? 'Yes' : 'No'}
                  </Detail>
                ) : null}
              </dl>

              <div className="mt-4 border-t border-ink-100 pt-4">
                <SectionLabel className="mb-2.5">Attachments</SectionLabel>
                <AttachmentList attachments={complaint.attachments} />
              </div>
            </CardContent>
          </Card>

          {complaint.resolutionSummary ? (
            <Card className="border-success-200">
              <CardContent className="pt-4">
                <SectionLabel className="mb-2.5 text-success-700">Outcome</SectionLabel>
                <p className="text-[13.5px] leading-relaxed text-ink-700">
                  {complaint.resolutionSummary}
                </p>
                {complaint.investigation?.outcome === 'UNSUBSTANTIATED' ? (
                  <p className="mt-3 flex gap-2.5 rounded-md border border-ink-200 bg-surface-sunken px-3 py-2.5 text-[12px] leading-relaxed text-ink-600">
                    <Info className="mt-0.5 size-3.5 shrink-0 text-ink-400" aria-hidden="true" />
                    {COPY.unsubstantiatedExplainer}
                  </p>
                ) : null}
              </CardContent>
            </Card>
          ) : null}

          <Conversation
            complaint={complaint}
            onUpdated={(next) => {
              result.setData(next)
            }}
          />
        </div>

        {/* ------------------------------------------------ side column */}
        <div className="grid min-w-0 gap-5">
          <Card>
            <CardContent className="pt-4">
              <SectionLabel className="mb-4">Status</SectionLabel>
              <ComplaintStatusTimeline complaint={complaint} />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-4">
              <SectionLabel className="mb-3">Who is handling this</SectionLabel>
              {complaint.assignedToId ? (
                <>
                  <div className="flex items-center gap-2.5">
                    <Avatar
                      initials={userById.get(complaint.assignedToId)?.initials ?? '??'}
                      size="md"
                      tone="muted"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-medium text-ink-900">
                        {userById.get(complaint.assignedToId)?.name}
                      </p>
                      <p className="truncate text-[12px] text-ink-500">
                        {userById.get(complaint.assignedToId)?.title}
                      </p>
                    </div>
                  </div>
                  <p className="mt-3 text-[12.5px] text-ink-500">
                    {departmentName(complaint.assignedDepartmentId)}
                  </p>
                </>
              ) : (
                <p className="flex items-start gap-2.5 text-[12.5px] leading-relaxed text-ink-500">
                  <UserCheck className="mt-0.5 size-3.5 shrink-0 text-ink-400" aria-hidden="true" />
                  Not yet assigned. The grievance cell is screening your complaint and will route it
                  to the right team.
                </p>
              )}

              {complaint.dueAt && STATUS_META[complaint.status].open ? (
                <p
                  className={cn(
                    'mt-3 flex items-center gap-2 border-t border-ink-100 pt-3 text-[12.5px] font-medium',
                    isOverdue(complaint.dueAt) ? 'text-danger-600' : 'text-ink-600',
                  )}
                >
                  <Clock className="size-3.5 shrink-0" aria-hidden="true" />
                  Next update {dueLabel(complaint.dueAt).toLowerCase()}
                </p>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-4">
              <SectionLabel className="mb-3">Your privacy</SectionLabel>
              <PrivacyBadge privacy={complaint.privacy} showNormal />
              <p className="mt-2.5 text-[12.5px] leading-relaxed text-ink-500">
                {PRIVACY_META[complaint.privacy].description}
              </p>
              {complaint.privacy === 'ANONYMOUS' ? (
                <p className="mt-2.5 flex gap-2 rounded-md border border-info-200 bg-info-50 px-2.5 py-2 text-[11.5px] leading-relaxed text-info-700">
                  <ShieldCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  You are communicating anonymously. Your name is not shown anywhere on this
                  complaint.
                </p>
              ) : null}
            </CardContent>
          </Card>

          {complaint.appeal ? (
            <Card className="border-warning-200">
              <CardContent className="pt-4">
                <SectionLabel className="mb-2.5 text-warning-700">
                  Further review requested
                </SectionLabel>
                <p className="text-[12.5px] leading-relaxed text-ink-700">
                  {complaint.appeal.reason}
                </p>
                <p className="mt-2 text-[11.5px] text-ink-400">
                  Requested {relativeTime(complaint.appeal.requestedAt)}
                </p>
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  )
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-[11.5px] font-medium text-ink-400">{label}</dt>
      <dd className="mt-0.5 text-[13px] text-ink-800">{children}</dd>
    </div>
  )
}

/* ------------------------------------------------------- conversation */

function Conversation({
  complaint,
  onUpdated,
}: {
  complaint: ComplaintView
  onUpdated: (next: ComplaintView) => void
}) {
  const user = useCurrentUser()
  const [body, setBody] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string>()

  const canReply = STATUS_META[complaint.status].open

  const send = async () => {
    if (body.trim().length < 2) {
      setError('Write a short message before sending.')
      return
    }
    setSending(true)
    setError(undefined)
    try {
      const next = await addMessage(user, complaint.reference, body)
      onUpdated(next)
      setBody('')
      toast.success('Reply sent', { description: 'The team handling your complaint can see it.' })
    } catch {
      toast.error('We couldn’t send that reply', { description: 'Please try again in a moment.' })
    } finally {
      setSending(false)
    }
  }

  return (
    <Card>
      <CardContent className="pt-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <SectionLabel>Updates and communication</SectionLabel>
          {complaint.privacy === 'ANONYMOUS' ? (
            <span className="text-[11.5px] font-medium text-info-700">
              You are communicating anonymously
            </span>
          ) : null}
        </div>

        {complaint.messages.length === 0 ? (
          <p className="rounded-lg border border-dashed border-ink-200 bg-surface-sunken px-4 py-6 text-center text-[12.5px] leading-relaxed text-ink-500">
            No messages yet. Once an officer picks up your complaint, their updates will appear here
            and you can reply directly.
          </p>
        ) : (
          <ol className="grid gap-4">
            {complaint.messages.map((message) => (
              <MessageBubble key={message.id} message={message} />
            ))}
          </ol>
        )}

        {canReply ? (
          <div className="mt-5 border-t border-ink-100 pt-4">
            <label
              htmlFor="reply"
              className="mb-1.5 block text-[13px] font-medium text-ink-700 select-none"
            >
              Add a reply
            </label>
            <Textarea
              id="reply"
              rows={3}
              value={body}
              onChange={(event) => {
                setBody(event.target.value)
                setError(undefined)
              }}
              placeholder="Tell the team what has changed, or answer their question…"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'reply-error' : 'reply-hint'}
            />
            {error ? (
              <p id="reply-error" role="alert" className="mt-1.5 text-[12.5px] font-medium text-danger-600">
                {error}
              </p>
            ) : null}
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
              <p id="reply-hint" className="text-[11.5px] text-ink-400">
                {complaint.privacy === 'ANONYMOUS'
                  ? 'Sent without revealing your identity.'
                  : 'Visible to the officers handling this complaint.'}
              </p>
              <Button
                variant="primary"
                size="sm"
                loading={sending}
                onClick={() => {
                  void send()
                }}
              >
                <Send aria-hidden="true" />
                Send reply
              </Button>
            </div>
          </div>
        ) : (
          <p className="mt-5 border-t border-ink-100 pt-4 text-[12.5px] text-ink-400">
            This complaint is closed, so replies are turned off. The full record stays available to
            you.
          </p>
        )}
      </CardContent>
    </Card>
  )
}

function MessageBubble({ message }: { message: Message }) {
  const author = message.authorId ? userById.get(message.authorId) : undefined
  const isMine = message.authorRole === 'STUDENT' || message.authorRole === 'TEACHER'
  const displayName = isMine
    ? (message.authorLabel ?? 'You')
    : (author?.name ?? message.authorLabel ?? 'Grievance Cell')
  const roleLabel = isMine ? undefined : (author?.title ?? ROLE_META[message.authorRole].label)

  return (
    <li className={cn('flex gap-3', isMine && 'flex-row-reverse')}>
      <Avatar
        initials={isMine ? 'YOU' : (author?.initials ?? '··')}
        size="sm"
        tone={isMine ? 'brand' : 'muted'}
        className={isMine ? 'text-[9px]' : undefined}
      />
      <div className={cn('min-w-0 max-w-[85%]', isMine && 'text-right')}>
        <div
          className={cn(
            'inline-block rounded-lg border px-3.5 py-2.5 text-left',
            message.isInfoRequest
              ? 'border-warning-200 bg-warning-50'
              : isMine
                ? 'border-brand-200 bg-brand-50'
                : 'border-ink-200 bg-surface-sunken',
          )}
        >
          <p className="text-[12px] font-semibold text-ink-800">
            {displayName}
            {roleLabel ? (
              <span className="ml-1.5 font-normal text-ink-500">{roleLabel}</span>
            ) : null}
            <span className="ml-2 text-[11px] font-normal text-ink-400">
              {relativeTime(message.at)}
            </span>
          </p>
          {message.isInfoRequest ? (
            <p className="mt-1 text-[11px] font-medium text-warning-700">
              Information requested — a reply is needed
            </p>
          ) : null}
          <p className="mt-1.5 text-[13px] leading-relaxed break-words whitespace-pre-line text-ink-700">
            {message.body}
          </p>
          {message.attachments && message.attachments.length > 0 ? (
            <div className="mt-2">
              <AttachmentList attachments={message.attachments} />
            </div>
          ) : null}
        </div>
      </div>
    </li>
  )
}

/* -------------------------------------------------- resolution / appeal */

function ResolutionDecision({
  complaint,
  onUpdated,
}: {
  complaint: ComplaintView
  onUpdated: (next: ComplaintView) => void
}) {
  const user = useCurrentUser()
  const [mode, setMode] = useState<'ask' | 'appeal' | 'rate'>('ask')
  const [reason, setReason] = useState('')
  const [rating, setRating] = useState<1 | 2 | 3 | 4 | 5>()
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const closed = complaint.status === 'CLOSED'
  const eligibility = reopenEligibility(complaint)

  const accept = async () => {
    setBusy(true)
    try {
      const next = await confirmResolution(user, complaint.reference, rating)
      onUpdated(next)
      toast.success('Complaint closed', {
        description: 'Thank you for confirming. The record stays available to you.',
      })
    } catch {
      toast.error('We couldn’t close that just now', { description: 'Please try again.' })
    } finally {
      setBusy(false)
    }
  }

  const appeal = async () => {
    if (reason.trim().length < 15) {
      setError('Please tell us what is still unresolved, in a sentence or two.')
      return
    }
    setBusy(true)
    setError(undefined)
    try {
      const next = await requestReview(user, complaint.reference, reason)
      onUpdated(next)
      toast.success('Further review requested', {
        description: 'The complaint has been reopened and passed to the Grievance Officer.',
      })
    } catch (cause) {
      toast.error('We couldn’t send that request', {
        description: cause instanceof ApiError ? cause.message : 'Please try again.',
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="border-success-200 bg-success-50/40">
      <CardContent className="pt-4">
        <div className="flex gap-3">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success-600" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <h2 className="text-[15px] font-semibold text-ink-900">
              {closed ? 'Still not resolved for you?' : 'Has this issue been resolved?'}
            </h2>
            <p className="mt-1 max-w-[62ch] text-[13px] leading-relaxed text-ink-600">
              {closed
                ? 'This complaint is closed, but you can still ask the Grievance Officer to look at it again.'
                : 'The team has recorded an outcome. If it worked, you can close this. If not, tell us what is still outstanding and the Grievance Officer will look at it again.'}
            </p>
            {eligibility.allowed ? (
              <p className="mt-1.5 text-[12px] text-ink-500">
                {eligibility.until
                  ? `You can ask for a further review until ${formatDate(eligibility.until)}`
                  : 'You can ask for a further review'}
                {` (${eligibility.remaining} of ${REOPEN_POLICY.maxReopens} left).`}
                {closed
                  ? ''
                  : ` If you do not reply, it closes automatically ${AUTO_CLOSE_AFTER_DAYS} days after the outcome.`}
              </p>
            ) : (
              <p className="mt-1.5 text-[12px] text-ink-500">{eligibility.reason}</p>
            )}

            {mode === 'ask' ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {closed ? null : (
                  <Button
                    variant="primary"
                    onClick={() => {
                      setMode('rate')
                    }}
                  >
                    Yes, close complaint
                  </Button>
                )}
                {eligibility.allowed ? (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setMode('appeal')
                    }}
                  >
                    <RotateCcw aria-hidden="true" />
                    {closed ? 'Request further review' : 'No, request further review'}
                  </Button>
                ) : null}
              </div>
            ) : null}

            {mode === 'rate' ? (
              <div className="mt-4">
                <p className="text-[13px] font-medium text-ink-700">
                  How satisfied are you with how this was handled?
                </p>
                <p className="mt-0.5 text-[12px] text-ink-500">Optional — it helps us improve.</p>
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  {([1, 2, 3, 4, 5] as const).map((value) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={rating === value}
                      onClick={() => {
                        setRating(value)
                      }}
                      className={cn(
                        'grid size-9 place-items-center rounded-md border transition-colors',
                        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600',
                        rating !== undefined && value <= rating
                          ? 'border-warning-500 bg-warning-50 text-warning-600'
                          : 'border-ink-200 bg-surface text-ink-300 hover:border-ink-300',
                      )}
                    >
                      <Star
                        className="size-4"
                        fill={rating !== undefined && value <= rating ? 'currentColor' : 'none'}
                        aria-hidden="true"
                      />
                      <span className="sr-only">{value} out of 5</span>
                    </button>
                  ))}
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button
                    variant="primary"
                    loading={busy}
                    onClick={() => {
                      void accept()
                    }}
                  >
                    Close complaint
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setMode('ask')
                    }}
                  >
                    Back
                  </Button>
                </div>
              </div>
            ) : null}

            {mode === 'appeal' ? (
              <div className="mt-4">
                <label
                  htmlFor="appeal-reason"
                  className="mb-1.5 block text-[13px] font-medium text-ink-700"
                >
                  What remains unresolved?
                </label>
                <Textarea
                  id="appeal-reason"
                  rows={4}
                  value={reason}
                  onChange={(event) => {
                    setReason(event.target.value)
                    setError(undefined)
                  }}
                  placeholder="Explain what is still happening, or what the outcome did not cover…"
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? 'appeal-error' : undefined}
                />
                {error ? (
                  <p
                    id="appeal-error"
                    role="alert"
                    className="mt-1.5 text-[12.5px] font-medium text-danger-600"
                  >
                    {error}
                  </p>
                ) : null}
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    variant="primary"
                    loading={busy}
                    onClick={() => {
                      void appeal()
                    }}
                  >
                    Request review
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setMode('ask')
                      setError(undefined)
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

/* --------------------------------------------------------- skeleton */

function DetailSkeleton() {
  return (
    <LoadingRegion label="Loading complaint" className="grid gap-6">
      <div className="grid gap-3">
        <Skeleton className="h-3 w-48" />
        <Skeleton className="h-6 w-[60%]" />
        <div className="flex gap-2">
          <Skeleton className="h-5 w-28 rounded-full" />
          <Skeleton className="h-5 w-20 rounded-full" />
          <Skeleton className="h-5 w-24 rounded-full" />
        </div>
      </div>
      <div className="grid gap-5 lg:grid-cols-[1.55fr_1fr]">
        <div className="grid gap-5">
          <div className="rounded-lg border border-ink-200 bg-surface p-5">
            <Skeleton className="h-3 w-32" />
            <div className="mt-4 grid gap-2">
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-[70%]" />
            </div>
          </div>
          <div className="rounded-lg border border-ink-200 bg-surface p-5">
            <Skeleton className="h-3 w-40" />
            <div className="mt-4 grid gap-4">
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="flex gap-3">
                  <Skeleton className="size-7 rounded-full" />
                  <Skeleton className="h-16 flex-1 rounded-lg" />
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="rounded-lg border border-ink-200 bg-surface p-5">
          <Skeleton className="h-3 w-20" />
          <div className="mt-4 grid gap-4">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="flex gap-3">
                <Skeleton className="size-4 rounded-full" />
                <Skeleton className="h-3.5 flex-1" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </LoadingRegion>
  )
}
