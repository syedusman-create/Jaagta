'use client'

import { useCallback, useState, useTransition } from 'react'

import { TimePicker } from '@/components/public/time-picker'
import { Button } from '@/components/ui/button'
import { moveMyVisit, patientTimes } from '@/lib/public-actions'
import { when } from '@/lib/time'

export function MoveVisit({ link, visit, today, phone }: { link: string; visit: string; today: string; phone: string | null }) {
  const load = useCallback((from: string) => patientTimes(link, visit, from), [link, visit])
  const [time, setTime] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [pending, start] = useTransition()
  return (
    <div className="space-y-4">
      <TimePicker load={load} from={today} chosen={time} onChoose={(one) => { setTime(one); setMessage('') }} phone={phone} />
      {time ? (
        <Button className="h-11 px-4" disabled={pending} onClick={() => start(async () => {
          const result = await moveMyVisit(link, visit, time).catch(() => ({ ok: false, message: 'We could not reach the server. Check your internet and try again.' }))
          if (!result.ok) setMessage(result.message)
        })}>{pending ? 'One moment…' : `Book ${when(time)}`}</Button>
      ) : null}
      {message ? <p role="alert" className="text-sm text-destructive">{message}</p> : null}
    </div>
  )
}
