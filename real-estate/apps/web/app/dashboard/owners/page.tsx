import { MessageCircle, Phone } from 'lucide-react'
import Link from 'next/link'

import { OwnerEditor } from '@/components/owners/owner-editor'
import { createClient } from '@/lib/backend/server'
import { whatsappNumber } from '@/lib/site/types'

const time = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })

export default async function OwnersPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const closed = (await searchParams).show === 'closed'
  const { data, error } = await (await createClient())
    .from('owner_enquiries')
    .select('*')
    .in('status', closed ? ['listed', 'closed'] : ['new', 'talking'])
    .order('created_at', { ascending: false })
    .limit(200)
  if (error) throw new Error(error.message)
  const owners = data ?? []
  const tab = (active: boolean) => `inline-flex h-10 items-center rounded-full border px-4 text-sm font-medium ${active ? 'border-primary bg-primary text-primary-foreground!' : 'bg-card hover:bg-muted'}`

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Owners</h1>
        <p className="mt-1 text-sm text-muted-foreground">People who asked you, on your website, to sell or let their home.</p>
      </div>
      <nav aria-label="Owners" className="flex gap-2">
        <Link href="/dashboard/owners" aria-current={closed ? undefined : 'page'} className={tab(!closed)}>Open</Link>
        <Link href="/dashboard/owners?show=closed" aria-current={closed ? 'page' : undefined} className={tab(closed)}>Listed or closed</Link>
      </nav>
      {owners.length ? (
        <ul className="space-y-3">
          {owners.map((owner) => (
            <li key={owner.id} className="rounded-xl border bg-card p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1"><h2 className="text-lg font-semibold">{owner.name}</h2><p className="text-sm text-muted-foreground">{time.format(new Date(owner.created_at))}</p></div>
              <p className="mt-1 font-medium">Wants to {owner.wants}: {[owner.property, owner.area].filter(Boolean).join(', ')}</p>
              {owner.message ? <p className="mt-2 text-sm leading-6 break-words whitespace-pre-line">{owner.message}</p> : null}
              <div className="mt-4 flex flex-wrap gap-2">
                <a href={`tel:${owner.phone.replace(/[^\d+]/g, '')}`} className="inline-flex h-10 items-center gap-2 rounded-md bg-action px-4 text-sm font-semibold text-action-foreground! hover:bg-action-hover"><Phone className="size-4" aria-hidden="true" /> Call {owner.phone}</a>
                <a href={`https://wa.me/${whatsappNumber(owner.phone)}`} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-2 rounded-md border bg-card px-4 text-sm font-semibold hover:bg-muted"><MessageCircle className="size-4" aria-hidden="true" /> WhatsApp</a>
              </div>
              <OwnerEditor id={owner.id} status={owner.status} notes={owner.notes ?? ''} />
            </li>
          ))}
        </ul>
      ) : <p className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">{closed ? 'Nothing here yet.' : 'Nobody is waiting. Requests from “Sell or let your home” on your website appear here.'}</p>}
    </div>
  )
}
