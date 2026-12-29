'use client'

import { startTransition, useActionState, useRef, useState } from 'react'

import { HomeGallery } from '@/components/site/home-gallery'
import { sendEnquiry, type EnquiryState } from '@/lib/site/actions'
import { homeFacts, homePlace, homePrice, homeTitle, isRental, type AgencySite, type SiteHome } from '@/lib/site/types'

const field =
  'mt-1.5 block w-full rounded-lg border border-brand-navy/25 bg-white px-3.5 text-base text-brand-navy outline-none focus:border-brand-gold-dark focus:ring-2 focus:ring-brand-gold/40'

export function HomesAndEnquiry({ site }: { site: AgencySite }) {
  const [deal, setDeal] = useState<'all' | 'buy' | 'rent'>('all')
  const [bhk, setBhk] = useState('')
  const [homeId, setHomeId] = useState('')
  const form = useRef<HTMLElement>(null)

  const hasBoth = site.homes.some(isRental) && site.homes.some((home) => !isRental(home))
  const sizes = [...new Set(site.homes.map((home) => home.bedrooms).filter((n): n is number => Boolean(n)))].sort((a, b) => a - b)
  const shown = site.homes.filter(
    (home) => (deal === 'all' || (deal === 'rent') === isRental(home)) && (!bhk || String(home.bedrooms) === bhk),
  )

  function ask(home: SiteHome) {
    setHomeId(home.id)
    form.current?.scrollIntoView()
    form.current?.querySelector<HTMLInputElement>('[name=name]')?.focus({ preventScroll: true })
  }

  const chip = (active: boolean) =>
    `h-10 rounded-full border px-4 text-sm font-semibold ${
      active ? 'border-brand-navy bg-brand-navy text-white' : 'border-brand-navy/20 bg-white hover:border-brand-navy/50'
    }`

  return (
    <>
      <main className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
          {site.homes.length ? 'Homes available now' : 'Tell us what you are looking for'}
        </h2>

        {site.homes.length === 0 ? (
          <p className="mt-3 max-w-xl leading-7 text-brand-navy/75">
            No homes are listed here at the moment. Leave your number below and we will call you when one fits.
          </p>
        ) : null}

        {hasBoth || sizes.length > 1 ? (
          <div className="mt-6 flex flex-wrap gap-2">
            {hasBoth
              ? (['all', 'buy', 'rent'] as const).map((value) => (
                  <button key={value} type="button" aria-pressed={deal === value} onClick={() => setDeal(value)} className={chip(deal === value)}>
                    {{ all: 'Buy or rent', buy: 'Buy', rent: 'Rent' }[value]}
                  </button>
                ))
              : null}
            {sizes.length > 1
              ? sizes.map((size) => {
                  const active = bhk === String(size)
                  return (
                    <button key={size} type="button" aria-pressed={active} onClick={() => setBhk(active ? '' : String(size))} className={chip(active)}>
                      {size} BHK
                    </button>
                  )
                })
              : null}
          </div>
        ) : null}

        {site.homes.length && !shown.length ? <p className="mt-8 text-brand-navy/75">No homes match. Try a different choice.</p> : null}

        <ul className="mt-8 grid gap-4 md:grid-cols-2">
          {shown.map((home) => (
            <li key={home.id} className="flex flex-col overflow-hidden rounded-xl border border-brand-navy/12 bg-white">
              {home.photos.length ? <HomeGallery photos={home.photos} title={[homeTitle(home), home.project].join(', ')} /> : null}
              <div className="flex flex-1 flex-col p-6 sm:p-7">
              <p className="text-3xl font-bold tracking-[-0.03em]">{homePrice(home)}</p>
              <h3 className="mt-3 text-lg font-semibold">
                {homeTitle(home)} {isRental(home) ? 'to rent' : 'for sale'}
              </h3>
              <p className="mt-1 text-brand-navy/75">{[home.project, homePlace(home)].filter(Boolean).join(', ')}</p>
              {homeFacts(home).length ? (
                <p className="mt-4 border-t border-brand-navy/10 pt-4 text-sm leading-6 text-brand-navy/80">{homeFacts(home).join(' · ')}</p>
              ) : null}
              {home.description ? <p className="mt-3 whitespace-pre-line text-sm leading-6 text-brand-navy/75">{home.description}</p> : null}
              {home.rera_number ? <p className="mt-3 break-words text-xs text-brand-navy/65">Project RERA: {home.rera_number}</p> : null}
              <div className="mt-auto pt-6">
                <button
                  type="button"
                  onClick={() => ask(home)}
                  className="h-11 w-full rounded-lg bg-action font-semibold text-white hover:bg-action-hover sm:w-auto sm:px-5"
                >
                  Ask about this home
                </button>
              </div>
              </div>
            </li>
          ))}
        </ul>
      </main>

      <section ref={form} id="enquiry" className="scroll-mt-4 bg-brand-ivory">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-8 sm:py-20 md:grid-cols-2">
          <div>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Ask us to call you</h2>
            <p className="mt-3 max-w-md leading-7 text-brand-navy/75">
              Your name and number go to {site.name}, so that we can call you back.
            </p>
          </div>
          <EnquiryForm site={site} homeId={homeId} setHomeId={setHomeId} />
        </div>
      </section>
    </>
  )
}

function EnquiryForm({ site, homeId, setHomeId }: { site: AgencySite; homeId: string; setHomeId: (id: string) => void }) {
  const [state, action, pending] = useActionState<EnquiryState, FormData>(sendEnquiry.bind(null, site.slug), { ok: false, message: '' })

  if (state.ok) {
    return (
      <div role="status" className="rounded-xl border border-brand-gold bg-white p-6">
        <p className="text-lg font-bold">Thank you. We have your number.</p>
        <p className="mt-2 leading-7 text-brand-navy/75">{site.name} will call you back.</p>
      </div>
    )
  }

  return (
    <form
      // Not a form action: that would empty the fields even when sending failed
      onSubmit={(event) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        startTransition(() => action(data))
      }}
      className="space-y-5"
    >
      <label className="block text-sm font-semibold">
        Your name
        <input name="name" required minLength={2} maxLength={80} autoComplete="name" className={`${field} h-12`} />
      </label>
      <label className="block text-sm font-semibold">
        Phone number
        <input name="phone" type="tel" required maxLength={20} autoComplete="tel" className={`${field} h-12`} />
      </label>
      {site.homes.length ? (
        <label className="block text-sm font-semibold">
          Home
          <select name="listing_id" value={homeId} onChange={(event) => setHomeId(event.target.value)} className={`${field} h-12`}>
            <option value="">Any home</option>
            {site.homes.map((home) => (
              <option key={home.id} value={home.id}>
                {homeTitle(home)}, {home.project}, {homePrice(home)}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <label className="block text-sm font-semibold">
        Message (optional)
        <textarea name="message" rows={3} maxLength={1000} className={`${field} py-3`} />
      </label>
      <label className="hidden" aria-hidden="true">
        Leave this empty
        <input name="website" tabIndex={-1} autoComplete="off" />
      </label>
      {state.message ? (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {state.message}
        </p>
      ) : null}
      <button type="submit" disabled={pending} className="h-12 w-full rounded-lg bg-action font-semibold text-white hover:bg-action-hover disabled:opacity-60 sm:w-auto sm:px-8">
        {pending ? 'Sending…' : 'Send enquiry'}
      </button>
    </form>
  )
}
