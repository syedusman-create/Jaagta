import Link from 'next/link'
import { MessageCircle, Phone } from 'lucide-react'

import { AlertsSwitch } from '@/components/alerts/alerts-switch'
import { AutoRefresh } from '@/components/enquiries/auto-refresh'
import { RepliedButton } from '@/components/enquiries/replied-button'
import { alertPublicKey } from '@/lib/alerts/send'
import { createClient } from '@/lib/backend/server'
import { whatsappNumber } from '@/lib/site/types'
import type { Tables } from '@realestate-crm/database'

type Props = { searchParams: Promise<{ show?: string }> }

function duration(since: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(since).getTime()) / 60_000))
  if (minutes < 1) return 'less than a minute'
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} h ${minutes % 60} min`
  const days = Math.floor(hours / 24)
  return `${days} day${days === 1 ? '' : 's'}`
}

const time = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })

export default async function EnquiriesPage({ searchParams }: Props) {
  const replied = (await searchParams).show === 'replied'
  const backend = await createClient()
  const inbox = () => backend.from('enquiry_inbox')

  const [listResult, countResult] = await Promise.all([
    replied
      ? inbox().select('*').is('waiting_since', null).order('last_enquiry_at', { ascending: false }).limit(100)
      : inbox().select('*').not('waiting_since', 'is', null).order('waiting_since').limit(100),
    inbox().select('lead_id', { count: 'exact', head: true }).not('waiting_since', 'is', null),
  ])

  if (listResult.error || countResult.error) {
    throw new Error(listResult.error?.message ?? countResult.error?.message)
  }

  const enquiries = (listResult.data ?? []) as Tables<'enquiry_inbox'>[]
  const tab = (active: boolean) =>
    `inline-flex h-10 items-center rounded-full border px-4 text-sm font-medium ${active ? 'border-primary bg-primary text-primary-foreground!' : 'bg-card hover:bg-muted'}`

  return (
    <div className="max-w-4xl space-y-6">
      <AutoRefresh />
      <div>
        <h1 className="text-2xl font-semibold">Enquiries</h1>
        <p className="mt-1 text-sm text-muted-foreground">Buyers who contacted you. Whoever has waited longest is first.</p>
      </div>

      {alertPublicKey ? <AlertsSwitch publicKey={alertPublicKey} onlyWhenOff /> : null}

      <nav aria-label="Enquiries" className="flex gap-2">
        <Link href="/dashboard/enquiries" aria-current={replied ? undefined : 'page'} className={tab(!replied)}>
          Waiting ({countResult.count ?? 0})
        </Link>
        <Link href="/dashboard/enquiries?show=replied" aria-current={replied ? 'page' : undefined} className={tab(replied)}>
          Replied
        </Link>
      </nav>

      {enquiries.length === 0 ? (
        <p className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">
          {replied ? 'No answered enquiries yet.' : 'Nobody is waiting. New enquiries from your website appear here.'}
        </p>
      ) : (
        <ul className="space-y-3">
          {enquiries.map((enquiry) => (
            <li key={enquiry.lead_id} className="rounded-xl border bg-card p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <Link href={`/dashboard/leads/${enquiry.lead_id}`} className="text-lg font-semibold hover:underline">
                  {enquiry.buyer_name}
                </Link>
                <p className="text-sm font-semibold">
                  {enquiry.waiting_since
                    ? `Waiting ${duration(enquiry.waiting_since)}`
                    : enquiry.last_contact_at
                      ? `Replied ${time.format(new Date(enquiry.last_contact_at))}`
                      : null}
                </p>
              </div>

              <p className="mt-1 text-sm text-muted-foreground">
                {[
                  enquiry.source_name,
                  enquiry.last_enquiry_at ? time.format(new Date(enquiry.last_enquiry_at)) : null,
                  enquiry.enquiries && enquiry.enquiries > 1 ? `${enquiry.enquiries} enquiries` : null,
                  enquiry.assigned_to ? `with ${enquiry.assigned_to}` : 'not assigned',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>

              {enquiry.home ? <p className="mt-3 text-sm font-medium">{enquiry.home}</p> : null}
              {enquiry.message ? <p className="mt-2 whitespace-pre-line break-words text-sm leading-6">{enquiry.message}</p> : null}

              <div className="mt-4 flex flex-wrap gap-2">
                {enquiry.phone ? (
                  <>
                    <a
                      href={`tel:${enquiry.phone.replace(/[^\d+]/g, '')}`}
                      className="inline-flex h-10 items-center gap-2 rounded-md bg-action px-4 text-sm font-semibold text-action-foreground! hover:bg-action-hover"
                    >
                      <Phone className="size-4" aria-hidden="true" /> Call {enquiry.phone}
                    </a>
                    <a
                      href={`https://wa.me/${whatsappNumber(enquiry.phone)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-10 items-center gap-2 rounded-md border bg-card px-4 text-sm font-semibold hover:bg-muted"
                    >
                      <MessageCircle className="size-4" aria-hidden="true" /> WhatsApp
                    </a>
                  </>
                ) : null}
                {enquiry.waiting_since && enquiry.lead_id ? <RepliedButton leadId={enquiry.lead_id} /> : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
