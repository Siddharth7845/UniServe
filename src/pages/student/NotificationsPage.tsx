import { BellOff, CheckCheck } from 'lucide-react'
import { useEffect } from 'react'

import { ErrorState } from '@/components/common/ErrorState'
import { PageHeader } from '@/components/layout/PageHeader'
import { NotificationItem } from '@/components/notifications/NotificationItem'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingRegion, Skeleton } from '@/components/ui/skeleton'
import { useAsync } from '@/hooks/useAsync'
import { useCurrentUser } from '@/hooks/useAuth'
import { APP_NAME } from '@/lib/constants'
import { dayBucket } from '@/lib/dates'
import { listNotifications, markAllRead, markRead } from '@/services/notifications'
import type { Notification } from '@/types'

const BUCKET_ORDER = ['Today', 'Yesterday', 'This week', 'Earlier']

export function StudentNotificationsPage() {
  const user = useCurrentUser()

  useEffect(() => {
    document.title = `Notifications · ${APP_NAME}`
  }, [])

  const result = useAsync(() => listNotifications(user), [user.id])
  const notifications = result.data ?? []
  const unread = notifications.filter((notification) => !notification.read).length

  const grouped = BUCKET_ORDER.map((bucket) => ({
    bucket,
    items: notifications.filter((notification) => dayBucket(notification.at) === bucket),
  })).filter((group) => group.items.length > 0)

  const readOne = (id: string) => {
    void markRead(user, id).then(() => {
      result.setData(
        notifications.map((notification) =>
          notification.id === id ? { ...notification, read: true } : notification,
        ),
      )
    })
  }

  const readAll = () => {
    void markAllRead(user).then(() => {
      result.setData(
        notifications.map((notification): Notification => ({ ...notification, read: true })),
      )
    })
  }

  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <PageHeader
        title="Notifications"
        description={
          unread > 0
            ? `${unread} unread ${unread === 1 ? 'update' : 'updates'} on your complaints.`
            : 'Updates on your complaints appear here.'
        }
        actions={
          unread > 0 ? (
            <Button variant="secondary" size="sm" onClick={readAll}>
              <CheckCheck aria-hidden="true" />
              Mark all as read
            </Button>
          ) : undefined
        }
      />

      {result.state === 'error' ? (
        <ErrorState error={result.error} onRetry={result.reload} context="your notifications" />
      ) : result.isFirstLoad ? (
        <Card>
          <LoadingRegion label="Loading notifications" className="divide-y divide-ink-100">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="flex gap-3 px-4 py-3.5">
                <Skeleton className="size-8 rounded-lg" />
                <div className="flex-1">
                  <Skeleton className="h-3.5 w-[60%]" />
                  <Skeleton className="mt-2 h-3 w-[85%]" />
                  <Skeleton className="mt-2 h-3 w-28" />
                </div>
              </div>
            ))}
          </LoadingRegion>
        </Card>
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={BellOff}
          title="No notifications"
          description="When an officer picks up a complaint, asks you something or records an outcome, you’ll hear about it here."
        />
      ) : (
        <div className="grid gap-5">
          {grouped.map((group) => (
            <section key={group.bucket}>
              <h2 className="mb-2 px-1 text-[11px] font-semibold tracking-[0.07em] text-ink-400 uppercase">
                {group.bucket}
              </h2>
              <Card className="overflow-hidden">
                <ul>
                  {group.items.map((notification) => (
                    <NotificationItem
                      key={notification.id}
                      notification={notification}
                      basePath="/student/complaints"
                      onRead={readOne}
                    />
                  ))}
                </ul>
              </Card>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
