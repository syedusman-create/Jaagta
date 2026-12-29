'use client'

import { MessageCircle, Phone } from 'lucide-react'
import Link from 'next/link'
import { useActionState, useState } from 'react'

import { finishVisit } from '@/app/dashboard/visits/actions'
import { ActionForm } from '@/components/ui/action-form'
import { Button } from '@/components/ui/button'
import { VisitForm, type Visit, type VisitHome } from '@/components/visits/visit-form'
import { whatsappNumber } from '@/lib/site/types'

const when = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
const status: Record<string, string> = { done: 'Done', missed: 'Buyer did not come', cancelled: 'Cancelled' }
const button = 'inline-flex h-10 items-center gap-2 rounded-md border bg-card px-4 text-sm font-semibold hover:bg-muted'

function details(visit: Visit) {
  return [
    `Hi ${visit.buyer_name}, your site visit is on ${when.format(new Date(visit.starts_at!))}.`,
    visit.homes_for_buyer ? `We will see: ${visit.homes_for_buyer}.` : null,
    visit.meeting_point ? `Meet at: ${visit.meeting_point}.` : null,
    'Please reply to confirm, or tell me if another time suits you better.',
    visit.agent_name,
  ]
    .filter(Boolean)
    .join('\n')
}

function Result({ visit, started }: { visit: Visit; started: boolean }) {
  const [state, action, pending] = useActionState(finishVisit, { ok: true, message: '', saved: 0 })
  return (
    <ActionForm action={action} className="space-y-4">
      <input type="hidden" name="visit_id" value={visit.id ?? ''} />
      {started ? (
        <label className="block space-y-2">
          <span className="text-sm font-medium">What happened?</span>
          <select name="status" className="h-10 w-full rounded-md border bg-background px-3 text-sm">
            <option value="done">The visit took place</option>
            <option value="missed">The buyer did not come</option>
            <option value="cancelled">It was cancelled</option>
          </select>
        </label>
      ) : (
        <input type="hidden" name="status" value="cancelled" />
      )}
      <label className="block space-y-2">
        <span className="text-sm font-medium">{started ? 'What did they say?' : 'Why is it cancelled? (optional)'}</span>
        <textarea name="feedback" rows={2} maxLength={2000} className="w-full rounded-md border bg-background px-3 py-2 text-sm" />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? 'Saving…' : started ? 'Save result' : 'Cancel this visit'}
        </Button>
        {state.message && !state.ok ? (
          <p role="alert" className="text-sm text-destructive">
            {state.message}
          </p>
        ) : null}
      </div>
    </ActionForm>
  )
}

/** One visit. `now` comes from the server, so both sides agree on what has started. */
export function VisitItem({ visit, homes, now, showBuyer }: { visit: Visit; homes: VisitHome[]; now: number; showBuyer?: boolean }) {
  const [open, setOpen] = useState<'change' | 'result' | null>(null)
  const booked = visit.status === 'booked'
  const started = new Date(visit.starts_at!).getTime() <= now
  const toggle = (panel: 'change' | 'result') => setOpen(open === panel ? null : panel)

  return (
    <li className="rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="font-semibold">
          {when.format(new Date(visit.starts_at!))}
          {showBuyer ? (
            <>
              {' · '}
              <Link href={`/dashboard/leads/${visit.lead_id}`} className="underline underline-offset-4">
                {visit.buyer_name}
              </Link>
            </>
          ) : null}
        </p>
        <p className="text-sm text-muted-foreground">
          {booked ? (started ? 'How did it go?' : `${visit.minutes} min`) : status[visit.status ?? '']}
          {visit.agent_name ? ` · ${visit.agent_name}` : ''}
        </p>
      </div>
      {visit.homes ? <p className="mt-2 text-sm">{visit.homes}</p> : null}
      {visit.meeting_point ? <p className="mt-1 text-sm text-muted-foreground">Meet at {visit.meeting_point}</p> : null}
      {visit.notes ? <p className="mt-1 text-sm break-words whitespace-pre-line text-muted-foreground">{visit.notes}</p> : null}
      {visit.feedback ? <p className="mt-2 text-sm break-words whitespace-pre-line">“{visit.feedback}”</p> : null}

      {booked ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {started ? (
            <button type="button" aria-expanded={open === 'result'} onClick={() => toggle('result')} className={button}>
              Record the result
            </button>
          ) : visit.phone ? (
            <a href={`https://wa.me/${whatsappNumber(visit.phone)}?text=${encodeURIComponent(details(visit))}`} target="_blank" rel="noreferrer" className={button}>
              <MessageCircle className="size-4" aria-hidden="true" /> Send details
            </a>
          ) : null}
          {visit.phone ? (
            <a href={`tel:${visit.phone.replace(/[^\d+]/g, '')}`} className={button}>
              <Phone className="size-4" aria-hidden="true" /> Call
            </a>
          ) : null}
          <button type="button" aria-expanded={open === 'change'} onClick={() => toggle('change')} className={button}>
            Change
          </button>
          {started ? null : (
            <button type="button" aria-expanded={open === 'result'} onClick={() => toggle('result')} className={button}>
              Cancel
            </button>
          )}
        </div>
      ) : null}

      {booked && open ? (
        <div className="mt-4 border-t pt-4">
          {open === 'change' ? (
            <VisitForm leadId={visit.lead_id!} homes={homes} visit={visit} onSaved={() => setOpen(null)} />
          ) : (
            <Result visit={visit} started={started} />
          )}
        </div>
      ) : null}
    </li>
  )
}
