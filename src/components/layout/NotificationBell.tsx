import { Bell } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { useCurrentUser } from '@/hooks/useAuth'
import { cn } from '@/lib/utils'
import { onStoreChange } from '@/services/client'
import { unreadCount } from '@/services/notifications'

/**
 * Header bell. The count is read synchronously from the store and refreshed on
 * every write, so the chrome never shows a spinner or a stale number.
 */
export function NotificationBell({ to }: { to: string }) {
  const user = useCurrentUser()
  const [count, setCount] = useState(() => unreadCount(user))

  useEffect(() => {
    setCount(unreadCount(user))
    return onStoreChange(() => {
      setCount(unreadCount(user))
    })
  }, [user])

  return (
    <Link
      to={to}
      className={cn(
        'relative grid size-9 place-items-center rounded-md text-ink-500 transition-colors duration-150',
        'hover:bg-ink-100 hover:text-ink-800',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600',
      )}
    >
      <Bell className="size-[18px]" aria-hidden="true" />
      {count > 0 ? (
        <span
          className={cn(
            'absolute top-1 right-1 grid min-w-4 place-items-center rounded-full',
            'bg-danger-600 px-1 text-[10px] leading-4 font-semibold text-white tabular-nums',
          )}
          aria-hidden="true"
        >
          {count > 9 ? '9+' : count}
        </span>
      ) : null}
      <span className="sr-only">
        Notifications
        {count > 0 ? `, ${count} unread` : ', none unread'}
      </span>
    </Link>
  )
}
