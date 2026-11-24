import { CloudOff, Lock, SearchX } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { ApiError } from '@/services/client'
import { cn } from '@/lib/utils'

/**
 * Friendly failure. Technical detail never reaches the student; the message is
 * chosen from the status code and the raw error is logged for developers only.
 */
export function ErrorState({
  error,
  onRetry,
  className,
  context = 'this page',
}: {
  error?: Error
  onRetry?: () => void
  className?: string
  /** Used in the copy: "We couldn't load your complaints." */
  context?: string
}) {
  const status = error instanceof ApiError ? error.status : 500

  const { icon: Icon, title, description, retryable } =
    status === 403
      ? {
          icon: Lock,
          title: 'You do not have access to this',
          description:
            'Your account does not have permission to view this page. If you think that is wrong, contact the grievance cell.',
          retryable: false,
        }
      : status === 404
        ? {
            icon: SearchX,
            title: 'We could not find that',
            description:
              'The record may have been closed or the link may be out of date. Try going back to your list.',
            retryable: false,
          }
        : {
            icon: CloudOff,
            title: `We couldn’t load ${context}`,
            description: 'The connection did not come back in time. Please try again.',
            retryable: true,
          }

  if (import.meta.env.DEV && error) {
    // eslint-disable-next-line no-console
    console.error('[UniServe]', error)
  }

  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center rounded-lg border border-ink-200 bg-surface px-6 py-14 text-center',
        className,
      )}
    >
      <span className="grid size-11 place-items-center rounded-xl bg-ink-100 text-ink-400">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <h3 className="mt-4 text-[15px] font-semibold text-ink-900">{title}</h3>
      <p className="mt-1.5 max-w-[44ch] text-[13px] leading-relaxed text-ink-500">{description}</p>
      {retryable && onRetry ? (
        <Button variant="secondary" className="mt-5" onClick={onRetry}>
          Retry
        </Button>
      ) : null}
    </div>
  )
}
