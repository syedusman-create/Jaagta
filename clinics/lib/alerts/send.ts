import 'server-only'

import { createHash } from 'node:crypto'
import { sendNotification } from 'web-push'

import { createPublicClient } from '@/lib/backend/public'

// Made once with scripts/alert-keys.mjs. New keys turn off everyone's alerts.
const publicKey = process.env.ALERT_PUBLIC_KEY
const privateKey = process.env.ALERT_PRIVATE_KEY
// The push services want an address of the sender, to complain to
const subject = process.env.ALERT_CONTACT ?? 'https://jaagta-clinics.amplify.app'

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

const TITLE: Record<string, (patient: string) => string> = {
  booked: (one) => `${one} booked a first visit`,
  accepted: (one) => `${one} accepted the plan`,
  changes: (one) => `${one} asked to change the plan`,
  moved: (one) => `${one} moved a visit`,
  cancelled: (one) => `${one} cancelled a visit`,
  late: (one) => `${one} cancelled late`,
  health: (one) => `${one} filled in the health form`,
}

/** Tells the team what a patient just did. Never fails: the change itself is already saved. */
export async function sendAlerts() {
  if (!privateKey) return
  try {
    const key = createHash('sha256').update(`alerts:${privateKey}`).digest('hex')
    const backend = createPublicClient()
    const { data, error } = await backend.rpc('take_alerts', { p_key: key })
    if (error) throw new Error(error.message)

    await Promise.all(
      ((data ?? []) as (AlertDevice & { patient_id: string; kind: string; patient: string; detail: string })[]).map(async (row) => {
        try {
          await sendAlert(row, { title: TITLE[row.kind]?.(row.patient) ?? 'New from a patient', body: row.detail || 'Tap to open', path: `/dashboard/patients/${row.patient_id}`, tag: `${row.patient_id} ${row.kind}` })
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
