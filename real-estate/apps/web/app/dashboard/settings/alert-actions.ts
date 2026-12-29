'use server'

import { sendAlert, type AlertDevice } from '@/lib/alerts/send'
import { createClient } from '@/lib/backend/server'

type Result = { ok: boolean; message: string }

export async function turnOnAlerts(device: AlertDevice): Promise<Result> {
  const backend = await createClient()
  const { error } = await backend.rpc('save_alert_device', { p_endpoint: String(device.endpoint), p_p256dh: String(device.p256dh), p_auth: String(device.auth) })
  if (error) {
    // 23514: the address is not one of the push services we know
    return { ok: false, message: error.code === '23514' ? 'Alerts don’t work in this browser. Try Chrome, or Safari on an iPhone.' : error.message }
  }

  try {
    await sendAlert(device, { title: 'Alerts are on', body: 'You will see new enquiries here.', path: '/dashboard/enquiries', tag: 'alerts-on' })
  } catch (reason) {
    console.error('The first alert was not sent', (reason as { statusCode?: number }).statusCode ?? reason)
    await backend.from('alert_devices').delete().eq('endpoint', String(device.endpoint))
    return { ok: false, message: 'A test alert could not be sent to this device. Please try again.' }
  }
  return { ok: true, message: 'Alerts are on. A test alert is on its way to this device.' }
}

export async function turnOffAlerts(endpoint: string): Promise<Result> {
  const backend = await createClient()
  const { error } = await backend.from('alert_devices').delete().eq('endpoint', endpoint)
  return error ? { ok: false, message: error.message } : { ok: true, message: 'Alerts are off on this device.' }
}

/** Whether this browser still gets this person's alerts. */
export async function hasAlerts(endpoint: string): Promise<boolean> {
  const backend = await createClient()
  const { data, error } = await backend.from('alert_devices').select('id').eq('endpoint', endpoint).maybeSingle()
  if (error) throw new Error(error.message)
  return Boolean(data)
}
