'use client'

import { useEffect, useState, useTransition } from 'react'

import { hasAlerts, turnOffAlerts, turnOnAlerts } from '@/app/dashboard/settings/alert-actions'
import { Button } from '@/components/ui/button'
import { currentSubscription } from '@/lib/alerts/browser'

type State = 'checking' | 'off' | 'on' | 'blocked' | 'iphone' | 'unsupported'

function bytes(base64url: string) {
  const text = atob(base64url.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(text, (character) => character.charCodeAt(0))
}

async function readState(): Promise<State> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    // An iPhone allows alerts only for a site on its home screen
    return /iPhone|iPad/.test(navigator.userAgent) ? 'iphone' : 'unsupported'
  }
  if (Notification.permission === 'denied') return 'blocked'
  const subscription = await currentSubscription()
  return subscription && Notification.permission === 'granted' && (await hasAlerts(subscription.endpoint)) ? 'on' : 'off'
}

/** Turns alerts from patients on or off in this browser. With onlyWhenOff, it shows nothing to someone who has them. */
export function AlertsSwitch({ publicKey, onlyWhenOff = false }: { publicKey: string; onlyWhenOff?: boolean }) {
  const [state, setState] = useState<State>('checking')
  const [message, setMessage] = useState('')
  const [pending, start] = useTransition()

  useEffect(() => {
    let current = true
    readState().then(
      (next) => current && setState(next),
      () => current && setState('off'),
    )
    return () => {
      current = false
    }
  }, [])

  const turnOn = () =>
    start(async () => {
      setMessage('')
      try {
        if ((await Notification.requestPermission()) !== 'granted') {
          setState(Notification.permission === 'denied' ? 'blocked' : 'off')
          return
        }
        await navigator.serviceWorker.register('/alerts-worker.js', { scope: '/' })
        const { pushManager } = await navigator.serviceWorker.ready
        // One made with older keys can't be used again
        await (await pushManager.getSubscription())?.unsubscribe()
        const subscription = await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(publicKey) })
        const { keys } = subscription.toJSON()
        const result = await turnOnAlerts({ endpoint: subscription.endpoint, p256dh: keys?.p256dh ?? '', auth: keys?.auth ?? '' })
        if (!result.ok) await subscription.unsubscribe()
        setState(result.ok ? 'on' : 'off')
        setMessage(result.message)
      } catch {
        setMessage('Alerts could not be turned on. Check your connection and try again.')
      }
    })

  const turnOff = () =>
    start(async () => {
      try {
        const subscription = await currentSubscription()
        if (subscription) {
          const result = await turnOffAlerts(subscription.endpoint)
          setMessage(result.message)
          if (!result.ok) return
          await subscription.unsubscribe()
        }
        setState('off')
      } catch {
        setMessage('Alerts could not be turned off. Check your connection and try again.')
      }
    })

  if (state === 'checking' || (onlyWhenOff && (state === 'unsupported' || (state === 'on' && !message)))) return null

  const text = {
    off: 'Get an alert on this device as soon as a patient books, moves or cancels, even when Jaagta is closed.',
    on: 'This device alerts you when a patient books, moves or cancels.',
    blocked: 'Alerts from Jaagta are blocked in this browser. Allow notifications for this site in the browser’s settings, then open this page again.',
    iphone: 'To get alerts on an iPhone, tap Share, then Add to Home Screen. Open Jaagta from there and turn alerts on.',
    unsupported: 'This browser can’t show alerts. Try Chrome on Android or a computer.',
  }[state]

  return (
    <section aria-label="Alerts" className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-xl border bg-card p-5">
      <div className="min-w-0 flex-1 basis-64">
        <h2 className="font-semibold">Alerts from patients</h2>
        <p className="mt-1 text-sm text-muted-foreground">{text}</p>
        <p role="status" className="text-sm font-medium">
          {message}
        </p>
      </div>
      {state === 'off' || state === 'on' ? (
        <Button type="button" variant={state === 'on' ? 'outline' : 'default'} className="h-10 px-4" disabled={pending} onClick={state === 'on' ? turnOff : turnOn}>
          {pending ? 'One moment…' : state === 'on' ? 'Turn off' : 'Turn on alerts'}
        </Button>
      ) : null}
    </section>
  )
}
