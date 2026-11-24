import { ArrowRight } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import {
  CategoryChip,
  ComplainantRoleBadge,
  DueBadge,
  PriorityBadge,
  PrivacyBadge,
  StatusBadge,
} from '@/components/complaints/badges'
import { ComplaintCard } from '@/components/complaints/ComplaintCard'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { departmentShortName } from '@/data/departments'
import { userById } from '@/data/users'
import { BLOCK_META } from '@/lib/constants'
import { useIsMobile } from '@/hooks/useMediaQuery'
import { dueShort, formatDate, relativeTime } from '@/lib/dates'
import type { ComplaintView } from '@/types'

/**
 * A deadline only means something while staff still owe work. Once a complaint
 * is resolved or closed its `dueAt` is history, and rendering a countdown from
 * it reads as an overdue item that nobody needs to act on.
 */
function deadlineLabel(complaint: ComplaintView): string {
  if (complaint.status === 'RESOLVED' || complaint.status === 'CLOSED') return '—'
  return dueShort(complaint.dueAt)
}

/**
 * One table, two audiences.
 *
 * The student variant is about "where is mine up to". The staff variant is
 * about "what do I do next", so it leads with the deadline and the owner and
 * shows the complainant as the service resolved them — a name, or an honest
 * "Anonymous complainant".
 */
export interface TableSelection {
  selected: Set<string>
  onToggle: (reference: string) => void
  onToggleAll: (references: string[]) => void
}

export function ComplaintTable({
  complaints,
  variant = 'student',
  selection,
}: {
  complaints: ComplaintView[]
  variant?: 'student' | 'staff'
  /** Staff desktop only: a checkbox per row for bulk actions. */
  selection?: TableSelection
}) {
  const isMobile = useIsMobile()
  const navigate = useNavigate()

  /* Below md the table becomes a card list — the same data, laid out for a
     thumb rather than a cursor. */
  if (isMobile) {
    return (
      <div className="grid gap-2.5">
        {complaints.map((complaint) =>
          variant === 'student' ? (
            <ComplaintCard key={complaint.id} complaint={complaint} />
          ) : (
            <StaffMobileRow key={complaint.id} complaint={complaint} />
          ),
        )}
      </div>
    )
  }

  const basePath = variant === 'student' ? '/student/complaints' : '/staff/complaints'

  return (
    <Table
      caption={
        variant === 'student'
          ? 'Your complaints, with status and last update'
          : 'Complaints in your queue, sorted by deadline'
      }
    >
      <TableHeader>
        <TableRow>
          {selection ? (
            <TableHead className="w-[2.5rem]">
              <Checkbox
                aria-label="Select every complaint on this page"
                checked={
                  complaints.length > 0 &&
                  complaints.every((complaint) => selection.selected.has(complaint.reference))
                }
                onCheckedChange={() => {
                  selection.onToggleAll(complaints.map((complaint) => complaint.reference))
                }}
              />
            </TableHead>
          ) : null}
          <TableHead className="w-[8.5rem]">ID</TableHead>
          <TableHead>Complaint</TableHead>
          <TableHead className="w-[8rem]">Category</TableHead>
          {variant === 'staff' ? <TableHead className="w-[6rem]">Priority</TableHead> : null}
          <TableHead className="w-[11rem]">Status</TableHead>
          {variant === 'staff' ? (
            <TableHead className="w-[11rem]">Assigned to</TableHead>
          ) : (
            <TableHead className="w-[7.5rem]">Submitted</TableHead>
          )}
          {variant === 'student' ? <TableHead className="w-[6rem]">Priority</TableHead> : null}
          <TableHead className="w-[7.5rem]">
            {variant === 'staff' ? 'Due' : 'Last update'}
          </TableHead>
          <TableHead className="w-[5rem]">
            <span className="sr-only">Action</span>
          </TableHead>
        </TableRow>
      </TableHeader>

      <TableBody>
        {complaints.map((complaint) => {
          const officer = complaint.assignedToId ? userById.get(complaint.assignedToId) : undefined
          const href = `${basePath}/${complaint.reference}`

          return (
            <TableRow
              key={complaint.id}
              interactive
              onClick={() => {
                void navigate(href)
              }}
            >
              {selection ? (
                <TableCell
                  onClick={(event) => {
                    event.stopPropagation()
                  }}
                >
                  <Checkbox
                    aria-label={`Select ${complaint.reference}`}
                    checked={selection.selected.has(complaint.reference)}
                    onCheckedChange={() => {
                      selection.onToggle(complaint.reference)
                    }}
                  />
                </TableCell>
              ) : null}
              <TableCell className="font-mono text-[12px] text-ink-500 tabular-nums">
                {complaint.reference}
              </TableCell>

              <TableCell>
                <div className="flex items-center gap-2">
                  <span className="max-w-[26rem] truncate font-medium text-ink-900">
                    {complaint.title}
                  </span>
                  <PrivacyBadge privacy={complaint.privacy} size="sm" />
                  {variant === 'staff' && complaint.transfer ? (
                    <Badge tone="warning" size="sm">
                      {complaint.transfer.automatic ? 'Escalated' : 'Transferred'}
                    </Badge>
                  ) : null}
                  {variant === 'staff' && complaint.supporterCount ? (
                    <Badge tone="neutral" size="sm">
                      {complaint.supporterCount + 1} affected
                    </Badge>
                  ) : null}
                </div>
                {variant === 'staff' ? (
                  <p className="mt-1 flex items-center gap-1.5 text-[11.5px] text-ink-400">
                    <ComplainantRoleBadge role={complaint.complainant.role} size="sm" />
                    <span>
                      {complaint.complainant.displayName}
                      {complaint.complainant.identity?.studentId
                        ? ` · ${complaint.complainant.identity.studentId}`
                        : ''}
                      {complaint.complainant.identity?.employeeId
                        ? ` · ${complaint.complainant.identity.employeeId}`
                        : ''}
                    </span>
                  </p>
                ) : null}
              </TableCell>

              <TableCell>
                <CategoryChip category={complaint.category} withIcon={false} />
                {variant === 'staff' && complaint.block ? (
                  <p className="mt-0.5 text-[11px] text-ink-400">
                    {BLOCK_META[complaint.block].label}
                  </p>
                ) : null}
              </TableCell>

              {variant === 'staff' ? (
                <TableCell>
                  <PriorityBadge priority={complaint.priority} size="sm" />
                </TableCell>
              ) : null}

              <TableCell>
                <StatusBadge status={complaint.status} size="sm" />
              </TableCell>

              {variant === 'staff' ? (
                <TableCell>
                  {officer ? (
                    <span className="flex items-center gap-2">
                      <Avatar initials={officer.initials} size="xs" tone="muted" />
                      <span className="truncate text-[12.5px]">{officer.name}</span>
                    </span>
                  ) : (
                    <span className="text-[12.5px] text-ink-400 italic">Unassigned</span>
                  )}
                </TableCell>
              ) : (
                <TableCell className="text-[12.5px] whitespace-nowrap text-ink-500 tabular-nums">
                  {formatDate(complaint.submittedAt)}
                </TableCell>
              )}

              {variant === 'student' ? (
                <TableCell>
                  <PriorityBadge priority={complaint.priority} size="sm" />
                </TableCell>
              ) : null}

              <TableCell className="whitespace-nowrap">
                {variant === 'staff' ? (
                  <DueBadge label={deadlineLabel(complaint)} overdue={complaint.isOverdue} />
                ) : (
                  <span className="text-[12.5px] text-ink-500">
                    {relativeTime(complaint.updatedAt)}
                  </span>
                )}
              </TableCell>

              <TableCell>
                <Button asChild variant="ghost" size="sm" className="text-brand-700">
                  <Link
                    to={href}
                    onClick={(event) => {
                      event.stopPropagation()
                    }}
                  >
                    Open
                    <ArrowRight aria-hidden="true" />
                  </Link>
                </Button>
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}

/** Dense mobile row for the staff queue: deadline first, then who owns it. */
function StaffMobileRow({ complaint }: { complaint: ComplaintView }) {
  return (
    <Link
      to={`/staff/complaints/${complaint.reference}`}
      className="block rounded-lg border border-ink-200 bg-surface p-3.5 shadow-sm transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="font-mono text-[11.5px] text-ink-500 tabular-nums">
          {complaint.reference}
        </span>
        <DueBadge label={deadlineLabel(complaint)} overdue={complaint.isOverdue} />
      </div>
      <p className="mt-1.5 text-[13.5px] leading-snug font-semibold text-ink-900">
        {complaint.title}
      </p>
      <p className="mt-0.5 text-[11.5px] text-ink-400">{complaint.complainant.displayName}</p>
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <ComplainantRoleBadge role={complaint.complainant.role} size="sm" />
        {complaint.block ? (
          <Badge tone="neutral" size="sm">
            {BLOCK_META[complaint.block].label}
          </Badge>
        ) : null}
        <StatusBadge status={complaint.status} size="sm" />
        <PriorityBadge priority={complaint.priority} size="sm" />
        <PrivacyBadge privacy={complaint.privacy} size="sm" />
      </div>
      <p className="mt-2 text-[12px] text-ink-500">
        {complaint.assignedToId ? userById.get(complaint.assignedToId)?.name : 'Unassigned'}
        {complaint.assignedDepartmentId
          ? ` · ${departmentShortName(complaint.assignedDepartmentId)}`
          : ''}
      </p>
    </Link>
  )
}
