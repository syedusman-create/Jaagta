'use client'

import { startTransition, useActionState, useState, type ReactNode } from 'react'

import { requestVisit, sendEnquiry, sendOwner, type EnquiryState } from '@/lib/site/actions'
import { cn } from '@/lib/utils'

const field = 'mt-1.5 block w-full rounded-lg border border-brand-navy/25 bg-white px-3.5 text-base font-normal text-brand-navy outline-none focus:border-brand-gold-dark focus:ring-2 focus:ring-brand-gold/40'
const choice = 'flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-brand-navy/20 bg-white px-2 text-center text-sm font-semibold hover:border-brand-gold-dark has-checked:border-brand-navy has-checked:bg-brand-navy has-checked:text-white has-focus-visible:ring-2 has-focus-visible:ring-brand-gold'

function Frame({ action, submit, done, children }: { action: (state: EnquiryState, form: FormData) => Promise<EnquiryState>; submit: string; done: string; children: ReactNode }) {
  const [state, send, pending] = useActionState(action, { ok: false, message: '' })
  if (state.ok) return <div role="status" className="rounded-xl border border-brand-gold bg-white p-6"><p className="text-lg font-bold">Thank you. We have your number.</p><p className="mt-1 leading-7 text-brand-navy/75">{done}</p></div>
  return (
    // Not a form action: that would empty the fields even when sending failed
    <form onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); startTransition(() => send(data)) }} className="space-y-4">
      {children}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <label className="block text-sm font-semibold">Your name<input name="name" required minLength={2} maxLength={80} autoComplete="name" className={`${field} h-12`} /></label>
        <label className="block text-sm font-semibold">Phone number<input name="phone" type="tel" required maxLength={20} autoComplete="tel" className={`${field} h-12`} /></label>
      </div>
      <label className="block text-sm font-semibold">Message (optional)<textarea name="message" rows={2} maxLength={800} className={`${field} py-3`} /></label>
      <label className="hidden" aria-hidden="true">Leave this empty<input name="website" tabIndex={-1} autoComplete="off" /></label>
      {state.message ? <p role="alert" className="text-sm font-semibold text-destructive">{state.message}</p> : null}
      <button type="submit" disabled={pending} className="h-12 w-full rounded-lg bg-action px-8 font-semibold text-white hover:bg-action-hover disabled:opacity-60">{pending ? 'Sending…' : submit}</button>
    </form>
  )
}

export function EnquiryForm({ slug, name, project }: { slug: string; name: string; project?: string }) {
  return <Frame action={sendEnquiry.bind(null, slug)} submit="Ask for a call" done={`${name} will call you back.`}>{project ? <input type="hidden" name="project" value={project} /> : null}</Frame>
}

/** Ask to visit a home, or only ask about it. days: { value: 2027-01-02, label: Sat 2 Jan } */
export function HomeForm({ slug, name, listing, days }: { slug: string; name: string; listing: string; days: { value: string; week: string; day: string }[] }) {
  const [visit, setVisit] = useState(true)
  const tab = (on: boolean) => cn('h-11 flex-1 border-b-2 text-sm font-semibold', on ? 'border-brand-gold-dark' : 'border-transparent text-brand-navy/65 hover:text-brand-navy')
  return (
    <div>
      <div className="mb-5 flex border-b border-brand-navy/10">
        <button type="button" aria-pressed={visit} onClick={() => setVisit(true)} className={tab(visit)}>Visit this home</button>
        <button type="button" aria-pressed={!visit} onClick={() => setVisit(false)} className={tab(!visit)}>Ask a question</button>
      </div>
      {visit ? (
        <Frame key="visit" action={requestVisit.bind(null, slug, listing)} submit="Ask for this visit" done={`${name} will call you to confirm the time.`}>
          <fieldset><legend className="mb-1.5 text-sm font-semibold">Day</legend><div className="grid grid-cols-4 gap-2">{days.map((one, index) => <label key={one.value} className={choice}><input type="radio" name="day" value={one.value} defaultChecked={index === 0} className="sr-only" /><span className="leading-5">{one.week}<span className="block">{one.day}</span></span></label>)}</div></fieldset>
          <fieldset><legend className="mb-1.5 text-sm font-semibold">Time of day</legend><div className="grid grid-cols-3 gap-2">{['morning', 'afternoon', 'evening'].map((one, index) => <label key={one} className={choice}><input type="radio" name="part" value={one} defaultChecked={index === 0} className="sr-only" /><span className="first-letter:uppercase">{one}</span></label>)}</div></fieldset>
        </Frame>
      ) : (
        <Frame key="ask" action={sendEnquiry.bind(null, slug)} submit="Ask for a call" done={`${name} will call you back.`}><input type="hidden" name="listing_id" value={listing} /></Frame>
      )}
      <p className="mt-3 text-sm leading-6 text-brand-navy/70">Your name and number go to {name} only.</p>
    </div>
  )
}

export function OwnerForm({ slug, name, areas }: { slug: string; name: string; areas: string[] }) {
  return (
    <Frame action={sendOwner.bind(null, slug)} submit="Ask for a call" done={`${name} will call you about your home.`}>
      <fieldset><legend className="mb-1.5 text-sm font-semibold">I want to</legend><div className="grid grid-cols-2 gap-2">{[['sell', 'Sell'], ['let', 'Let it out']].map(([value, label], index) => <label key={value} className={choice}><input type="radio" name="wants" value={value} defaultChecked={index === 0} className="sr-only" />{label}</label>)}</div></fieldset>
      <label className="block text-sm font-semibold">The home<input name="property" required maxLength={200} placeholder="3 BHK flat, 1,450 sq ft" className={`${field} h-12`} /></label>
      <label className="block text-sm font-semibold">Area or project<input name="area" required maxLength={100} list="owner-areas" className={`${field} h-12`} /><datalist id="owner-areas">{areas.map((area) => <option key={area} value={area} />)}</datalist></label>
    </Frame>
  )
}
