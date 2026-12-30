import 'server-only'

import { createHash } from 'node:crypto'
import { sendNotification } from 'web-push'

import { createPublicClient } from '@/lib/backend/public'

// Made once with scripts/alert-keys.mjs. New keys turn off everyone's alerts.
const publicKey = process.env.ALERT_PUBLIC_KEY
const privateKey = process.env.ALERT_PRIVATE_KEY
// The push services want an address of the sender, to complain to
const subject = process.env.ALERT_CONTACT ?? 'https://jaagta-real-estate.amplify.app'

/** The browser needs this to turn alerts on. Null when alerts are not set up. */
export const alertPublicKey = publicKey && privateKey ? publicKey : null

export type AlertDevice = { endpoint: string; p256dh: string; auth: string }

// The same services as in the alert_devices table: never send to any other address
const SERVICES = /^https:\/\/(fcm\.googleapis\.com|web\.push\.apple\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)\//

export async function sendAlert(device: AlertDevice, alert: { title: string; body: string; path: string; tag: string }) {
  if (!publicKey || !privateKey || !SERVICES.test(device.endpoint)) throw new Error('This alert can’t be sent.')
  await sendNotification({ endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } }, JSON.stringify(alert), {
    vapidDetails: { subject, publicKey, privateKey },
    TTL: 60 * 60,
    urgency: 'high',
    timeout: 4000,
  })
}

/** Tells the agents about enquiries that just came in. Never fails: the enquiry itself is already saved. */
export async function sendEnquiryAlerts() {
  if (!privateKey) return
  try {
    const key = createHash('sha256').update(`alerts:${privateKey}`).digest('hex')
    const backend = createPublicClient()
    const { data, error } = await backend.rpc('take_enquiry_alerts', { p_key: key })
    if (error) throw new Error(error.message)

    await Promise.all(
      ((data ?? []) as (AlertDevice & { lead_id: string | null; owner_wants: 'sell' | 'let' | null; buyer: string; home: string | null })[]).map(async (row) => {
        try {
          await sendAlert(row, {
            title: row.owner_wants ? `${row.buyer} wants to ${row.owner_wants} a home` : `New enquiry from ${row.buyer}`,
            body: row.home ? (row.owner_wants ? row.home : `About ${row.home}`) : 'From your website',
            path: row.lead_id ? `/dashboard/leads/${row.lead_id}` : '/dashboard/owners',
            tag: row.lead_id ?? row.buyer,
          })
        } catch (reason) {
          const status = (reason as { statusCode?: number }).statusCode
          // The browser is gone, or its owner turned alerts off there
          if (status === 404 || status === 410) await backend.rpc('drop_alert_device', { p_key: key, p_endpoint: row.endpoint })
          else console.error('An alert was not sent', status ?? reason)
        }
      }),
    )
  } catch (reason) {
    console.error('Alerts were not sent', reason)
  }
}
