import { clone, notifyStoreChange, request } from '@/services/client'
import { db } from '@/services/store'
import type { Notification, User } from '@/types'

export async function listNotifications(viewer: User): Promise<Notification[]> {
  return request(
    () =>
      clone(
        db.notifications
          .filter((notification) => notification.userId === viewer.id)
          .sort((a, b) => b.at.localeCompare(a.at)),
      ),
    { scope: 'notifications' },
  )
}

/** Synchronous count for the header bell — no spinner in the chrome. */
export function unreadCount(viewer: User): number {
  return db.notifications.filter(
    (notification) => notification.userId === viewer.id && !notification.read,
  ).length
}

export async function markRead(viewer: User, notificationId: string): Promise<void> {
  return request(() => {
    const notification = db.notifications.find(
      (entry) => entry.id === notificationId && entry.userId === viewer.id,
    )
    if (notification) notification.read = true
    notifyStoreChange()
  })
}

export async function markAllRead(viewer: User): Promise<void> {
  return request(() => {
    db.notifications.forEach((notification) => {
      if (notification.userId === viewer.id) notification.read = true
    })
    notifyStoreChange()
  })
}
