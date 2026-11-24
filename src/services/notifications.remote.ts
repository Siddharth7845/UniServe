import { notifyStoreChange } from '@/services/client'
import { api, getToken } from '@/services/http'
import type { Notification, User } from '@/types'

let cachedUnread = 0
let polling = false

const POLL_MS = 30_000

async function refreshUnread(): Promise<void> {
  if (!getToken()) {
    cachedUnread = 0
    return
  }
  try {
    const { count } = await api<{ count: number }>('GET', '/notifications/unread-count')
    if (count !== cachedUnread) {
      cachedUnread = count
      notifyStoreChange()
    }
  } catch {
    /* A missed poll is harmless; the next one tries again. */
  }
}

/** Starts one background check for new notifications, however many bells render. */
function ensurePolling(): void {
  if (polling) return
  polling = true
  void refreshUnread()
  window.setInterval(() => {
    void refreshUnread()
  }, POLL_MS)
}

export async function listNotifications(_viewer: User): Promise<Notification[]> {
  const { items } = await api<{ items: Notification[] }>('GET', '/notifications')
  cachedUnread = items.filter((item) => !item.read).length
  return items
}

/** Synchronous, so the header bell never shows a spinner. Backed by a poll. */
export function unreadCount(_viewer: User): number {
  ensurePolling()
  return cachedUnread
}

export async function markRead(_viewer: User, notificationId: string): Promise<void> {
  await api('POST', `/notifications/${encodeURIComponent(notificationId)}/read`, {})
  cachedUnread = Math.max(0, cachedUnread - 1)
  notifyStoreChange()
}

export async function markAllRead(_viewer: User): Promise<void> {
  await api('POST', '/notifications/read-all', {})
  cachedUnread = 0
  notifyStoreChange()
}
