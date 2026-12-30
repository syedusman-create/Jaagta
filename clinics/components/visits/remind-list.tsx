'use client'

import { Check } from 'lucide-react'
import { useState, useTransition } from 'react'

import { markReminded } from '@/app/dashboard/actions'
import { Button } from '@/components/ui/button'
import { whatsapp } from '@/lib/types'

type Reminder = { id: string; name: string; phone: string; time: string; message: string; link: string; reminded: boolean }

/** One tap opens WhatsApp with the words ready; the person still presses send. */
export function RemindList({ reminders }: { reminders: Reminder[] }) {
  return <ul className="divide-y">{reminders.map((one) => <Row key={one.id} {...one} />)}</ul>
}

function Row({ id, name, phone, time, message, link, reminded }: Reminder) {
  const [opened, setOpened] = useState(reminded)
  const [, begin] = useTransition()
  return (
    <li className="flex items-center justify-between gap-3 px-4 py-3 text-sm leading-6 sm:px-5">
      <span className="min-w-0"><strong className="font-semibold">{name}</strong><span className="block text-muted-foreground">{time}</span></span>
      <span className="flex shrink-0 items-center gap-2">
        {opened ? <span className="flex items-center gap-1 text-muted-foreground"><Check className="size-4" aria-hidden="true" />Opened</span> : null}
        <Button type="button" variant="outline" className="h-9 px-3" aria-label={`Remind ${name}`} onClick={() => { window.open(whatsapp(phone, `${message} ${window.location.origin}${link}`), '_blank', 'noreferrer'); setOpened(true); begin(() => markReminded(id)) }}>{opened ? 'Again' : 'Remind'}</Button>
      </span>
    </li>
  )
}
