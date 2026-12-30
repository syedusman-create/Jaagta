import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'

import { Booking } from '@/components/public/booking'
import { buttonVariants } from '@/components/ui/button'
import { createPublicClient } from '@/lib/backend/public'
import type { PracticePage } from '@/lib/public'
import { minuteClock, today, weekdayName } from '@/lib/time'
import { map, PLACE, rupees, type Place } from '@/lib/types'

export const dynamic = 'force-dynamic'

const read = cache(async (slug: string) => {
  if (!/^[a-z0-9-]{3,60}$/i.test(slug)) return null
  const { data, error } = await createPublicClient().rpc('practice_page', { p_slug: slug })
  if (error) throw new Error(error.message)
  return data as PracticePage | null
})

export async function generateMetadata({ params }: { params: Promise<{ practice: string }> }): Promise<Metadata> {
  const practice = await read((await params).practice)
  return practice ? { title: { absolute: practice.name }, description: practice.about ?? `Book a first visit with ${practice.name}.` } : {}
}

/** Mon to Fri, 9:00 am to 1:00 pm: days with the same hours on one line */
function hoursOf(hours: PracticePage['professionals'][number]['hours'], place: Place) {
  const lines: { from: number; to: number; text: string }[] = []
  for (let day = 1; day <= 7; day += 1) {
    const text = hours.filter((one) => one.weekday === day && one.place === place).map((one) => `${minuteClock(one.starts)} to ${minuteClock(one.ends)}`).join(', ')
    if (!text) continue
    const last = lines.at(-1)
    if (last && last.text === text && last.to === day - 1) last.to = day
    else lines.push({ from: day, to: day, text })
  }
  return lines.map((one) => ({ days: one.from === one.to ? weekdayName(one.from) : `${weekdayName(one.from).slice(0, 3)} to ${weekdayName(one.to).slice(0, 3)}`, text: one.text }))
}

export default async function PracticeSite({ params }: { params: Promise<{ practice: string }> }) {
  const practice = await read((await params).practice)
  if (!practice) notFound()
  const alone = practice.professionals.length === 1 ? practice.professionals[0]! : null
  const year = new Date().getFullYear()

  return (
    <div className="min-h-dvh">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-8">
          <p className="min-w-0 truncate font-semibold">{practice.name}</p>
          <div className="flex shrink-0 gap-2">
            {practice.phone ? <a href={`tel:${practice.phone}`} className={buttonVariants({ variant: 'outline', className: 'h-10 px-4' })}>Call</a> : null}
            <a href="#book" className={buttonVariants({ className: 'h-10 px-4 lg:hidden' })}>Book</a>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl items-start gap-x-14 gap-y-10 px-4 py-8 sm:px-8 sm:py-12 lg:grid-cols-[minmax(0,1fr)_27rem]">
        <div className="min-w-0 space-y-10">
          <section>
            {alone && alone.name !== practice.name ? <p className="font-semibold text-brand-gold-dark">{alone.title}</p> : null}
            <h1 className="text-4xl leading-[1.08] text-balance break-words sm:text-5xl">{alone ? alone.name : practice.name}</h1>
            {practice.about ? <p className="mt-5 max-w-xl text-lg leading-8 text-pretty">{practice.about}</p> : null}
          </section>

          {practice.professionals.map((one) => (
            <section key={one.id} className="border-t pt-6">
              {alone ? null : <><h2 className="text-2xl">{one.name}</h2><p className="mt-0.5 font-semibold text-brand-gold-dark">{one.title}</p></>}
              <div className={`grid gap-8 sm:grid-cols-2 ${alone ? '' : 'mt-5'}`}>
                {one.treats.length ? (
                  <div>
                    <h3 className="text-base">Treats</h3>
                    <ul className="mt-3 space-y-2">{one.treats.map((item) => <li key={item} className="border-l-2 border-brand-gold pl-3 leading-6 break-words">{item}</li>)}</ul>
                  </div>
                ) : null}
                <dl className="space-y-3 text-sm leading-6">
                  <div><dt className="text-muted-foreground">Qualifications</dt><dd className="font-medium break-words">{one.qualifications}</dd></div>
                  <div><dt className="text-muted-foreground">Registration number</dt><dd className="font-medium break-words">{one.registration}</dd></div>
                  {one.practising_since ? <div><dt className="text-muted-foreground">Practising since</dt><dd className="font-medium">{one.practising_since}{year - one.practising_since > 1 ? `, ${year - one.practising_since} years` : ''}</dd></div> : null}
                  {one.languages ? <div><dt className="text-muted-foreground">Speaks</dt><dd className="font-medium">{one.languages}</dd></div> : null}
                  {(['clinic', 'home'] as const).map((place) => {
                    const lines = hoursOf(one.hours, place)
                    return lines.length ? <div key={place}><dt className="text-muted-foreground">{PLACE[place]}</dt>{lines.map((line) => <dd key={line.days} className="font-medium">{line.days}, {line.text}</dd>)}</div> : null
                  })}
                </dl>
              </div>
            </section>
          ))}

          <section className="border-t pt-6">
            <h2 className="text-xl">Visits and fees</h2>
            <ul className="mt-3 divide-y">
              {practice.services.map((service) => (
                <li key={service.id} className="flex flex-wrap justify-between gap-x-8 gap-y-1 py-4">
                  <div className="min-w-0 flex-1 basis-60"><p className="font-semibold">{service.name}, {service.minutes} minutes</p>{service.about ? <p className="mt-0.5 text-sm leading-6 text-muted-foreground">{service.about}</p> : null}</div>
                  <p className="text-sm leading-6 font-medium">{service.clinic_fee !== null ? <span className="block">Clinic {rupees(service.clinic_fee)}</span> : null}{service.home_fee !== null ? <span className="block">Home {rupees(service.home_fee)}</span> : null}</p>
                </li>
              ))}
            </ul>
            <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">If you need more visits after the first one, you get a plan with every date and the total cost. Nothing is booked until you accept it.</p>
          </section>

          {practice.clinic_address || practice.home_areas.length ? (
            <section className="grid gap-8 border-t pt-6 sm:grid-cols-2">
              {practice.clinic_address ? <div><h2 className="text-xl">The clinic</h2><p className="mt-2 leading-7 whitespace-pre-line">{practice.clinic_address}</p><a href={map(practice.clinic_address)} target="_blank" rel="noreferrer" className="mt-1 inline-block text-sm font-semibold text-brand-gold-dark underline">Directions</a></div> : null}
              {practice.home_areas.length ? <div><h2 className="text-xl">Home visits in</h2><p className="mt-2 leading-7">{practice.home_areas.join(', ')}</p></div> : null}
            </section>
          ) : null}
        </div>

        <section id="book" className="scroll-mt-4 rounded-2xl border bg-card p-5 shadow-[0_18px_50px_-24px_rgba(7,21,34,0.35)] sm:p-7 lg:sticky lg:top-8 lg:max-h-[calc(100dvh-4rem)] lg:overflow-y-auto">
          <h2 className="mb-5 text-2xl">Book a first visit</h2>
          <Booking practice={practice} today={today()} />
        </section>
      </main>

      <footer className="border-t px-4 py-6 text-center text-xs text-muted-foreground">Booking by <a href="/" className="font-semibold underline">Jaagta</a></footer>
    </div>
  )
}
