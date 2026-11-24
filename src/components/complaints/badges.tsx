import { CATEGORY_META, OUTCOME_META, PRIORITY_META, PRIVACY_META, STATUS_META } from '@/lib/constants'
import { Badge } from '@/components/ui/badge'
import { Tooltip } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import type { CategoryId, ComplaintStatus, Outcome, Priority, PrivacyMode, Role } from '@/types'

/**
 * Status, priority, privacy and outcome each render as a plain outlined tag:
 * a small dot for the tone plus the text label. Colour is never the only
 * signal, and the accessible name always spells out what the state means
 * rather than repeating the label.
 */

export function StatusBadge({
  status,
  size = 'md',
  className,
}: {
  status: ComplaintStatus
  size?: 'sm' | 'md'
  className?: string
}) {
  const meta = STATUS_META[status]

  return (
    <Tooltip content={meta.description}>
      <Badge tone={meta.tone} size={size} className={className}>
        {meta.label}
        <span className="sr-only"> — {meta.description}</span>
      </Badge>
    </Tooltip>
  )
}

export function PriorityBadge({
  priority,
  size = 'md',
  className,
}: {
  priority: Priority
  size?: 'sm' | 'md'
  className?: string
}) {
  const meta = PRIORITY_META[priority]

  /* Low and medium stay plain text — if everything looks urgent, nothing is. */
  const quiet = priority === 'LOW' || priority === 'MEDIUM'

  return (
    <Tooltip content={meta.description}>
      <Badge tone={meta.tone} size={size} flat={quiet} className={className}>
        {meta.label}
        <span className="sr-only"> priority — {meta.description}</span>
      </Badge>
    </Tooltip>
  )
}

export function PrivacyBadge({
  privacy,
  size = 'md',
  className,
  showNormal = false,
}: {
  privacy: PrivacyMode
  size?: 'sm' | 'md'
  className?: string
  /** Normal mode is the default, so it is usually not worth a badge. */
  showNormal?: boolean
}) {
  if (privacy === 'NORMAL' && !showNormal) return null

  const meta = PRIVACY_META[privacy]

  return (
    <Tooltip content={meta.tooltip}>
      <Badge tone={meta.tone} size={size} className={className}>
        {meta.shortLabel}
        <span className="sr-only"> — {meta.tooltip}</span>
      </Badge>
    </Tooltip>
  )
}

/**
 * Whether a student or a teacher raised the complaint. This says nothing about
 * who the person is, so it is safe to show even on anonymous complaints.
 */
export function ComplainantRoleBadge({
  role,
  size = 'md',
  className,
}: {
  role: Role
  size?: 'sm' | 'md'
  className?: string
}) {
  const isTeacher = role === 'TEACHER'

  return (
    <Badge tone={isTeacher ? 'brand' : 'neutral'} size={size} className={className}>
      {isTeacher ? 'Teacher' : 'Student'}
      <span className="sr-only"> — this complaint was submitted by a {isTeacher ? 'teacher' : 'student'}</span>
    </Badge>
  )
}

export function OutcomeBadge({
  outcome,
  size = 'md',
  className,
}: {
  outcome: Outcome
  size?: 'sm' | 'md'
  className?: string
}) {
  const meta = OUTCOME_META[outcome]

  return (
    <Tooltip content={meta.description}>
      <Badge tone={meta.tone} size={size} className={className}>
        {meta.label}
      </Badge>
    </Tooltip>
  )
}

export function CategoryChip({
  category,
  className,
  withIcon = true,
}: {
  category: CategoryId
  className?: string
  withIcon?: boolean
}) {
  const meta = CATEGORY_META[category]
  const Icon = meta.icon

  return (
    <span className={cn('inline-flex items-center gap-1.5 text-[12.5px] text-ink-500', className)}>
      {withIcon ? <Icon className="size-3.5 text-ink-400" aria-hidden="true" /> : null}
      {meta.label}
    </span>
  )
}

/** Square icon tile used on the category chooser and complaint headers. */
export function CategoryIcon({
  category,
  size = 'md',
  className,
}: {
  category: CategoryId
  size?: 'sm' | 'md' | 'lg'
  className?: string
}) {
  const Icon = CATEGORY_META[category].icon
  const box = { sm: 'size-7 rounded-md', md: 'size-9 rounded-lg', lg: 'size-11 rounded-xl' }[size]
  const glyph = { sm: 'size-3.5', md: 'size-4.5', lg: 'size-5' }[size]

  return (
    <span
      className={cn('grid shrink-0 place-items-center bg-ink-100 text-ink-600', box, className)}
    >
      <Icon className={glyph} aria-hidden="true" />
    </span>
  )
}

/** Deadline chip. Overdue is the only state that goes red. */
export function DueBadge({
  label,
  overdue,
  size = 'sm',
}: {
  label: string
  overdue: boolean
  size?: 'sm' | 'md'
}) {
  return (
    <Badge tone={overdue ? 'danger' : 'neutral'} size={size} flat={!overdue}>
      {overdue ? <span className="sr-only">Overdue: </span> : null}
      {label}
    </Badge>
  )
}
