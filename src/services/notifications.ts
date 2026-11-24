import { USE_API } from '@/config'
import * as mock from '@/services/notifications.mock'
import * as remote from '@/services/notifications.remote'

const impl = USE_API ? remote : mock

export const listNotifications = impl.listNotifications
export const unreadCount = impl.unreadCount
export const markRead = impl.markRead
export const markAllRead = impl.markAllRead
