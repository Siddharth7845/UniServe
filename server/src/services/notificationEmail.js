import { config, mailConfigured } from '../config.js'
import { isComplainant } from '../lib/permissions.js'
import { User } from '../models/User.js'
import { sendMail } from './mailer.js'

/**
 * Sends an email copy of the in-app notifications that were marked as worth
 * one (information requests, outcomes, escalations, new work for an officer).
 *
 * Runs after the request has finished and never throws: a slow or failing mail
 * server must not block or undo the change that caused the notification. When
 * email is not configured this does nothing; the in-app notification is enough.
 */
export function emailNotifications(items) {
  if (!mailConfigured || items.length === 0) return
  void deliver(items).catch((error) => {
    console.error('Notification email failed:', error?.message ?? error)
  })
}

async function deliver(items) {
  const ids = [...new Set(items.map((item) => item.userId))]
  const users = await User.find({ id: { $in: ids } }, { id: 1, email: 1, role: 1, name: 1 }).lean()
  const byId = new Map(users.map((user) => [user.id, user]))
  const site = config.clientOrigins[0] ?? ''

  for (const item of items) {
    const user = byId.get(item.userId)
    if (!user?.email) continue
    const path = isComplainant(user.role) ? '/student/complaints/' : '/staff/complaints/'
    const link = item.complaintReference && site ? `${site}${path}${item.complaintReference}` : site

    try {
      await sendMail({
        to: user.email,
        subject: `${item.title} · UniServe`,
        text: [
          `Hello ${user.name?.split(' ')[0] ?? ''},`.trim(),
          '',
          item.body,
          '',
          link ? `Open it here: ${link}` : 'Sign in to UniServe to see the details.',
          '',
          'This is an automatic message from the UniServe grievance portal. Please reply on the portal, not to this email.',
        ].join('\n'),
      })
    } catch (error) {
      console.error(`Notification email to ${item.userId} failed:`, error?.message ?? error)
    }
  }
}
