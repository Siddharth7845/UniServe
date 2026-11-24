import { CheckCircle2, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'

import { StatusBadge } from '@/components/complaints/badges'
import { Button } from '@/components/ui/button'
import { useCurrentUser } from '@/hooks/useAuth'
import { useDebounced } from '@/hooks/useDebounced'
import { blockTypeOf } from '@/lib/constants'
import { relativeTime } from '@/lib/dates'
import { ME_TOO_CATEGORIES } from '@/lib/similarity'
import { ApiError } from '@/services/client'
import { similarComplaints, supportComplaint } from '@/services/complaints'
import type { BlockId, CategoryId, SimilarComplaint } from '@/types'

/**
 * While someone writes a facility complaint, shows open complaints that look
 * like the same problem so they can say "this is my problem too" instead of
 * filing it again. Only the title, status and date of a match are shown —
 * never who filed it.
 */
export function SimilarComplaints({
  block,
  complaintType,
  category,
  title,
}: {
  block: BlockId | null | undefined
  complaintType: string | null | undefined
  category: CategoryId | null
  title: string
}) {
  const user = useCurrentUser()
  const debouncedTitle = useDebounced(title.trim(), 500)
  const [matches, setMatches] = useState<SimilarComplaint[]>([])
  const [joining, setJoining] = useState<string>()
  const [joined, setJoined] = useState<{ reference: string; reports: number }>()

  const typeLabel = block && complaintType ? blockTypeOf(block, complaintType)?.label : undefined
  const eligible = Boolean(block && category && ME_TOO_CATEGORIES.includes(category) && debouncedTitle.length >= 8)

  useEffect(() => {
    if (!eligible || !block) {
      setMatches([])
      return
    }
    let current = true
    similarComplaints(user, { block, typeLabel, title: debouncedTitle })
      .then((items) => {
        if (current) setMatches(items)
      })
      .catch(() => {
        /* Suggestions are a convenience; a failure just shows none. */
        if (current) setMatches([])
      })
    return () => {
      current = false
    }
  }, [eligible, block, typeLabel, debouncedTitle, user])

  if (joined) {
    return (
      <div role="status" className="rounded-lg border border-success-200 bg-success-50/60 p-4">
        <p className="flex items-center gap-2 text-[13.5px] font-semibold text-ink-900">
          <CheckCircle2 className="size-4 text-success-600" aria-hidden="true" />
          You’ve been added to {joined.reference}
        </p>
        <p className="mt-1 text-[12.5px] leading-relaxed text-ink-600">
          {joined.reports} people have now reported this. The team handling it can see that more
          people are affected, and you’ll be notified when it is resolved. You don’t need to submit
          a new complaint — unless your problem is different.
        </p>
        <Button asChild variant="secondary" size="sm" className="mt-3">
          <Link to="/student/complaints">Back to my complaints</Link>
        </Button>
      </div>
    )
  }

  if (matches.length === 0) return null

  const join = async (reference: string) => {
    setJoining(reference)
    try {
      setJoined(await supportComplaint(user, reference))
    } catch (cause) {
      toast.error('Could not add you to that complaint', {
        description: cause instanceof ApiError ? cause.message : 'Please submit your own instead.',
      })
    } finally {
      setJoining(undefined)
    }
  }

  return (
    <div className="rounded-lg border border-info-200 bg-info-50/50 p-4" aria-live="polite">
      <p className="flex items-center gap-2 text-[13.5px] font-semibold text-ink-900">
        <Users className="size-4 text-info-700" aria-hidden="true" />
        Someone may have reported this already
      </p>
      <p className="mt-1 text-[12.5px] leading-relaxed text-ink-600">
        If one of these is your problem, add yourself to it — it shows the team more people are
        affected and you’ll hear when it’s fixed. Otherwise, carry on below.
      </p>
      <ul className="mt-3 grid gap-2">
        {matches.map((match) => (
          <li
            key={match.reference}
            className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-ink-200 bg-surface px-3 py-2.5"
          >
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium text-ink-900">{match.title}</p>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-ink-500">
                <StatusBadge status={match.status} size="sm" />
                <span>Reported {relativeTime(match.submittedAt)}</span>
                <span>· {match.reports} affected</span>
              </p>
            </div>
            {match.supported ? (
              <span className="text-[12px] font-medium text-success-700">You’ve already added yourself</span>
            ) : (
              <Button
                size="sm"
                variant="secondary"
                loading={joining === match.reference}
                disabled={Boolean(joining)}
                onClick={() => void join(match.reference)}
              >
                This is my problem too
              </Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
