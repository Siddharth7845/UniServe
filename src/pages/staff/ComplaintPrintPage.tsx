import { ArrowLeft, Printer } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'

import { ErrorState } from '@/components/common/ErrorState'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/input'
import { LoadingRegion, Skeleton } from '@/components/ui/skeleton'
import { departmentName } from '@/data/departments'
import { userById } from '@/data/users'
import { useAsync } from '@/hooks/useAsync'
import { useCurrentUser } from '@/hooks/useAuth'
import {
  APP_NAME,
  BLOCK_META,
  CATEGORY_META,
  INSTITUTION,
  INSTITUTION_CREST,
  OUTCOME_META,
  PRIORITY_META,
  PRIVACY_META,
  ROLE_META,
  STATUS_META,
} from '@/lib/constants'
import { formatDate, formatDateTime } from '@/lib/dates'
import { getComplaint } from '@/services/complaints'
import type { ComplaintView, TimelineEventType } from '@/types'

/** Timeline entries that describe something the college did, rather than chatter. */
const ACTION_EVENTS: TimelineEventType[] = [
  'SCREENED',
  'ASSIGNED',
  'REASSIGNED',
  'STATUS_CHANGED',
  'PRIORITY_CHANGED',
  'INFO_REQUESTED',
  'INVESTIGATION_STARTED',
  'OUTCOME_RECORDED',
  'RESOLVED',
  'REOPENED',
  'TRANSFERRED',
  'CLOSED',
]

/**
 * A printable complaint report: complainant details first, then the complaint,
 * then the actions recommended or taken, and finally the administrator's
 * signature. "Print / Save as PDF" uses the browser's own print dialog, so the
 * same page also produces a PDF with no extra library.
 */
export function StaffComplaintPrintPage() {
  const user = useCurrentUser()
  const { reference = '' } = useParams()
  const result = useAsync(() => getComplaint(user, reference), [user.id, reference])
  const complaint = result.data

  const [recommended, setRecommended] = useState('')

  useEffect(() => {
    document.title = complaint
      ? `Complaint report ${complaint.reference} · ${APP_NAME}`
      : `Complaint report · ${APP_NAME}`
  }, [complaint])

  if (result.state === 'error') {
    return <ErrorState error={result.error} onRetry={result.reload} context="this complaint" />
  }

  if (result.isFirstLoad || !complaint) {
    return (
      <LoadingRegion label="Loading complaint report" className="mx-auto max-w-3xl p-6">
        <Skeleton className="h-8 w-1/2" />
        <Skeleton className="mt-4 h-64 w-full" />
      </LoadingRegion>
    )
  }

  return (
    <div className="min-h-dvh bg-canvas print:bg-white">
      {/* ------------------------------------------------ screen-only bar */}
      <div className="print:hidden sticky top-0 z-30 border-b border-ink-200 bg-surface/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[210mm] flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Button asChild variant="ghost" size="sm">
            <Link to={`/staff/complaints/${complaint.reference}`}>
              <ArrowLeft aria-hidden="true" />
              Back to complaint
            </Link>
          </Button>
          <div className="flex items-center gap-3">
            <span className="hidden text-[12px] text-ink-500 sm:inline">
              Choose “Save as PDF” in the print window to download a PDF.
            </span>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                window.print()
              }}
            >
              <Printer aria-hidden="true" />
              Print / Save as PDF
            </Button>
          </div>
        </div>
      </div>

      {/* ----------------------------------------------------------- paper */}
      <article className="mx-auto my-6 max-w-[210mm] border border-ink-200 bg-white p-8 text-ink-900 shadow-md sm:p-10 print:my-0 print:max-w-none print:border-0 print:p-0 print:shadow-none">
        <header className="flex items-start justify-between gap-4 border-b-2 border-ink-900 pb-4">
          <div className="flex items-center gap-3">
            <img
              src={INSTITUTION_CREST}
              alt=""
              width={52}
              height={52}
              className="size-14 shrink-0 object-contain"
            />
            <div>
              <p className="text-[15px] leading-tight font-bold">{INSTITUTION}</p>
              <p className="mt-0.5 text-[12.5px] text-ink-600">
                Grievance Cell · Complaint Report
              </p>
            </div>
          </div>
          <div className="text-right text-[12px] leading-relaxed text-ink-600">
            <p className="font-mono text-[13px] font-semibold text-ink-900">
              {complaint.reference}
            </p>
            <p>Printed {formatDate(new Date().toISOString())}</p>
          </div>
        </header>

        <Section number={1} title="Complainant information">
          <ComplainantInfo complaint={complaint} />
        </Section>

        <Section number={2} title="Complaint description">
          <ComplaintInfo complaint={complaint} />
        </Section>

        <Section number={3} title="Actions recommended / taken">
          <Actions complaint={complaint} />

          <div className="mt-4">
            <p className="text-[12px] font-semibold tracking-wide text-ink-500 uppercase">
              Recommended actions
            </p>
            {/* An editable box on screen; plain text on paper. */}
            <Textarea
              rows={4}
              value={recommended}
              onChange={(event) => {
                setRecommended(event.target.value)
              }}
              placeholder="Type any further actions you recommend. This is included when you print."
              className="mt-1.5 print:hidden"
              aria-label="Recommended actions"
            />
            <div className="mt-1.5 hidden min-h-16 rounded-md border border-ink-300 px-3 py-2 text-[12.5px] leading-relaxed whitespace-pre-line print:block">
              {recommended.trim() || ' '}
            </div>
          </div>
        </Section>

        <Section number={4} title="Administrator’s signature">
          <div className="grid gap-8 pt-6 sm:grid-cols-2">
            <div>
              <div className="h-14 border-b border-ink-900" />
              <p className="mt-1.5 text-[12.5px] font-semibold">{user.name}</p>
              <p className="text-[12px] text-ink-600">
                {user.title ?? ROLE_META[user.role].label}
                {user.officerBlock ? ` · ${BLOCK_META[user.officerBlock].label}` : ''}
                {user.departmentId && !user.officerBlock ? ` · ${departmentName(user.departmentId)}` : ''}
              </p>
              <p className="mt-0.5 text-[11.5px] text-ink-500">Signature</p>
            </div>
            <div>
              <div className="h-14 border-b border-ink-900" />
              <p className="mt-1.5 text-[12.5px] font-semibold">Date</p>
              <p className="mt-0.5 text-[11.5px] text-ink-500">Seal / stamp, if applicable</p>
            </div>
          </div>
        </Section>

        <footer className="mt-8 border-t border-ink-200 pt-3 text-[11px] text-ink-500">
          Generated from {APP_NAME}. Internal notes and restricted records are not part of this
          report.
        </footer>
      </article>
    </div>
  )
}

/* ------------------------------------------------------------- pieces */

function Section({
  number,
  title,
  children,
}: {
  number: number
  title: string
  children: ReactNode
}) {
  return (
    <section className="mt-6 break-inside-avoid-page">
      <h2 className="mb-2.5 border-b border-ink-300 pb-1.5 text-[13.5px] font-bold tracking-wide text-ink-900 uppercase">
        {number}. {title}
      </h2>
      {children}
    </section>
  )
}

function Grid({ rows }: { rows: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-1 overflow-hidden rounded-md border border-ink-300 sm:grid-cols-2">
      {rows.map((row, index) => (
        <div
          key={row.label}
          className={`grid grid-cols-[8.5rem_1fr] gap-2 border-ink-200 px-3 py-2 ${
            index >= 2 ? 'border-t' : ''
          } ${index % 2 === 1 ? 'sm:border-l' : ''} ${index === 1 ? 'max-sm:border-t' : ''}`}
        >
          <dt className="text-[11.5px] font-semibold text-ink-500">{row.label}</dt>
          <dd className="text-[12.5px] break-words text-ink-900">{row.value}</dd>
        </div>
      ))}
    </dl>
  )
}

function ComplainantInfo({ complaint }: { complaint: ComplaintView }) {
  const { complainant } = complaint
  const identity = complainant.identity
  const isTeacher = complainant.role === 'TEACHER'

  const rows: { label: string; value: ReactNode }[] = [
    { label: 'Submitted by', value: isTeacher ? 'Teacher' : 'Student' },
    { label: 'Name', value: complainant.displayName },
  ]

  if (identity) {
    if (isTeacher) {
      rows.push(
        { label: 'Employee ID', value: identity.employeeId ?? '—' },
        { label: 'Designation', value: identity.designation ?? '—' },
        { label: 'Department', value: identity.department ?? '—' },
      )
    } else {
      rows.push(
        { label: 'URN', value: identity.studentId ?? '—' },
        { label: 'Programme', value: identity.programme ?? identity.course ?? '—' },
        { label: 'Year / batch', value: identity.year ? `Year ${identity.year}` : (identity.batch ?? '—') },
        { label: 'Section', value: identity.section ?? '—' },
      )
    }
    rows.push(
      { label: 'Email', value: identity.email },
      { label: 'Phone', value: identity.phone ?? '—' },
    )
  } else {
    rows.push({
      label: 'Identity',
      value: complainant.withheldReason ?? 'Withheld under the complainant’s privacy choice.',
    })
  }

  rows.push({ label: 'Privacy', value: PRIVACY_META[complaint.privacy].label })

  return <Grid rows={rows} />
}

function ComplaintInfo({ complaint }: { complaint: ComplaintView }) {
  const rows: { label: string; value: ReactNode }[] = [
    { label: 'Complaint ID', value: <span className="font-mono">{complaint.reference}</span> },
    { label: 'Date submitted', value: formatDateTime(complaint.submittedAt) },
    { label: 'Block', value: complaint.block ? BLOCK_META[complaint.block].label : '—' },
    {
      label: 'Complaint type',
      value: complaint.typeLabel ?? CATEGORY_META[complaint.category].label,
    },
    { label: 'Priority', value: PRIORITY_META[complaint.priority].label },
    { label: 'Status', value: STATUS_META[complaint.status].label },
    { label: 'Incident date', value: formatDateTime(complaint.incidentAt) },
    { label: 'Location', value: complaint.location ?? '—' },
  ]

  return (
    <div className="grid gap-3">
      <Grid rows={rows} />

      <div className="rounded-md border border-ink-300 px-3 py-2.5">
        <p className="text-[11.5px] font-semibold text-ink-500">Title</p>
        <p className="mt-0.5 text-[13px] font-semibold">{complaint.title}</p>
        <p className="mt-2.5 text-[11.5px] font-semibold text-ink-500">Description</p>
        <p className="mt-0.5 text-[12.5px] leading-relaxed break-words whitespace-pre-line">
          {complaint.description}
        </p>
        {complaint.involvedParties ? (
          <>
            <p className="mt-2.5 text-[11.5px] font-semibold text-ink-500">Who or what is involved</p>
            <p className="mt-0.5 text-[12.5px]">{complaint.involvedParties}</p>
          </>
        ) : null}
        {complaint.attachments.length > 0 ? (
          <>
            <p className="mt-2.5 text-[11.5px] font-semibold text-ink-500">Attachments</p>
            <ul className="mt-0.5 list-inside list-disc text-[12.5px]">
              {complaint.attachments.map((attachment) => (
                <li key={attachment.id}>{attachment.filename}</li>
              ))}
            </ul>
          </>
        ) : null}
      </div>
    </div>
  )
}

function Actions({ complaint }: { complaint: ComplaintView }) {
  const investigation = complaint.investigation
  const events = complaint.timeline.filter(
    (event) => !event.internal && ACTION_EVENTS.includes(event.type),
  )
  const nothing =
    events.length === 0 &&
    !investigation?.actionsTaken.length &&
    !investigation?.findings &&
    !complaint.resolutionSummary

  return (
    <div className="grid gap-3">
      {events.length > 0 ? (
        <table className="w-full border-collapse overflow-hidden rounded-md border border-ink-300 text-left text-[12px]">
          <thead className="bg-ink-100">
            <tr>
              <th className="w-[8.5rem] border-b border-ink-300 px-3 py-1.5 font-semibold">Date</th>
              <th className="border-b border-ink-300 px-3 py-1.5 font-semibold">Action taken</th>
              <th className="w-[9rem] border-b border-ink-300 px-3 py-1.5 font-semibold">By</th>
            </tr>
          </thead>
          <tbody>
            {events.map((event) => (
              <tr key={event.id} className="align-top">
                <td className="border-b border-ink-200 px-3 py-1.5 whitespace-nowrap tabular-nums">
                  {formatDate(event.at)}
                </td>
                <td className="border-b border-ink-200 px-3 py-1.5">
                  {event.label}
                  {event.detail ? (
                    <span className="block text-ink-600">{event.detail}</span>
                  ) : null}
                </td>
                <td className="border-b border-ink-200 px-3 py-1.5">
                  {event.actorId ? (userById.get(event.actorId)?.name ?? 'System') : 'System'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}

      {investigation && investigation.actionsTaken.length > 0 ? (
        <div className="rounded-md border border-ink-300 px-3 py-2.5">
          <p className="text-[11.5px] font-semibold text-ink-500">Investigation steps</p>
          <ul className="mt-1 list-inside list-disc text-[12.5px] leading-relaxed">
            {investigation.actionsTaken.map((item) => (
              <li key={item.id}>
                {item.action}{' '}
                <span className="text-ink-500">
                  ({formatDate(item.at)}, {userById.get(item.byId)?.name ?? 'Staff'})
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {investigation?.outcome || investigation?.findings || complaint.resolutionSummary ? (
        <div className="rounded-md border border-ink-300 px-3 py-2.5">
          {investigation?.outcome ? (
            <p className="text-[12.5px]">
              <span className="font-semibold">Outcome: </span>
              {OUTCOME_META[investigation.outcome].label}
            </p>
          ) : null}
          {investigation?.findings ? (
            <p className="mt-1 text-[12.5px] leading-relaxed whitespace-pre-line">
              <span className="font-semibold">Findings: </span>
              {investigation.findings}
            </p>
          ) : null}
          {complaint.resolutionSummary ? (
            <p className="mt-1 text-[12.5px] leading-relaxed whitespace-pre-line">
              <span className="font-semibold">Resolution: </span>
              {complaint.resolutionSummary}
            </p>
          ) : null}
        </div>
      ) : null}

      {nothing ? (
        <p className="rounded-md border border-dashed border-ink-300 px-3 py-3 text-[12.5px] text-ink-500">
          No actions have been recorded yet.
        </p>
      ) : null}
    </div>
  )
}
