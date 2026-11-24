import {
  BellRing,
  CheckCircle2,
  Clock,
  MessageSquareReply,
  RotateCcw,
  UserCheck,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'

import { relativeTime } from '@/lib/dates'
import { cn } from '@/lib/utils'
import type { Notification, NotificationKind } from '@/types'

const KIND_META: Record<NotificationKind, { icon: LucideIcon; classes: string }> = {
  ASSIGNED: { icon: UserCheck, classes: 'bg-brand-50 text-brand-700' },
  INFO_REQUESTED: { icon: MessageSquareReply, classes: 'bg-warning-50 text-warning-700' },
  UPDATE: { icon: BellRing, classes: 'bg-info-50 text-info-700' },
  RESOLVED: { icon: CheckCircle2, classes: 'bg-success-50 text-success-700' },
  REOPENED: { icon: RotateCcw, classes: 'bg-warning-50 text-warning-700' },
  DUE_SOON: { icon: Clock, classes: 'bg-warning-50 text-warning-700' },
  STATUS_CHANGED: { icon: BellRing, classes: 'bg-info-50 text-info-700' },
}

export function NotificationItem({
  notification,
  basePath,
  onRead,
}: {
  notification: Notification
  basePath: string
  onRead: (id: string) => void
}) {
  const meta = KIND_META[notification.kind]
  const Icon = meta.icon

  const body = (
    <>
      <span className={cn('grid size-8 shrink-0 place-items-center rounded-lg', meta.classes)}>
        <Icon className="size-4" aria-hidden="true" />
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex items-start gap-2">
          <span
            className={cn(
              'text-[13.5px] leading-snug',
              notification.read ? 'text-ink-700' : 'font-semibold text-ink-900',
            )}
          >
            {notification.title}
          </span>
          {!notification.read ? (
            <span
              className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-600"
              aria-label="Unread"
            />
          ) : null}
        </span>
        <span className="mt-0.5 block text-[12.5px] leading-relaxed text-ink-500">
          {notification.body}
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-x-2 text-[11.5px] text-ink-400">
          {notification.complaintReference ? (
            <span className="font-mono tabular-nums">{notification.complaintReference}</span>
          ) : null}
          {notification.complaintReference ? <span aria-hidden="true">·</span> : null}
          <span>{relativeTime(notification.at)}</span>
        </span>
      </span>
    </>
  )

  const shell = cn(
    'flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors duration-150',
    notification.read ? 'bg-surface' : 'bg-brand-50/45',
    'hover:bg-ink-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600',
  )

  if (notification.complaintReference) {
    return (
      <li className="border-b border-ink-100 last:border-0">
        <Link
          to={`${basePath}/${notification.complaintReference}`}
          className={shell}
          onClick={() => {
            if (!notification.read) onRead(notification.id)
          }}
        >
          {body}
        </Link>
      </li>
    )
  }

  return (
    <li className="border-b border-ink-100 last:border-0">
      <button
        type="button"
        className={shell}
        onClick={() => {
          if (!notification.read) onRead(notification.id)
        }}
      >
        {body}
      </button>
    </li>
  )
}
