import type { Metadata } from 'next'
import Link from 'next/link'

import { Booking } from '@/components/public/booking'
import { pageOf } from '@/lib/links'
import { leavePractice, readPractice } from '@/lib/site'
import { today } from '@/lib/time'
import { count } from '@/lib/types'

type Props = { params: Promise<{ practice: string }>; searchParams: Promise<{ with?: string; place?: string; at?: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const practice = await readPractice((await params).practice)
  return practice ? { title: { absolute: `Book a visit, ${practice.name}` } } : {}
}

export default async function BookPage({ params, searchParams }: Props) {
  const [practice, asked] = await Promise.all([params.then((one) => readPractice(one.practice)), searchParams])
  if (!practice) return leavePractice((await params).practice, '/book')
  const time = typeof asked.at === 'string' && !Number.isNaN(Date.parse(asked.at)) && Date.parse(asked.at) > Date.now() ? asked.at : undefined

  return (
    <main data-booking className="mx-auto grid max-w-6xl items-start gap-x-16 gap-y-10 px-4 py-8 sm:px-8 sm:py-14 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
      <section>
        <h1 className="mb-6 text-3xl tracking-tight sm:text-4xl">Book a first visit</h1>
        <div className="rounded-2xl border bg-card p-5 sm:p-8"><Booking practice={practice} today={today()} first={{ professional: asked.with, place: asked.place, time }} /></div>
      </section>
      <aside className="space-y-8 lg:sticky lg:top-24 lg:pt-16">
        <div>
          <h2 className="text-lg">Good to know</h2>
          <ul className="mt-3 space-y-3 leading-7 text-foreground/80">
            <li>Bring earlier reports, scans and prescriptions, and the names of the medicines you take.</li>
            <li>{practice.late_hours ? `You can move or cancel up to ${count(practice.late_hours, 'hour')} before, on your own page.` : 'You can move or cancel on your own page.'}</li>
            <li>You pay {practice.name} directly. Nothing is paid here.</li>
          </ul>
        </div>
        {practice.clinic_address ? <div><h2 className="text-lg">At the clinic</h2><p className="mt-2 leading-7 whitespace-pre-line text-foreground/80">{practice.clinic_address}</p>{practice.arrival ? <p className="mt-2 text-sm leading-6 whitespace-pre-line text-muted-foreground">{practice.arrival}</p> : null}</div> : null}
        <div className="border-l-2 border-brand-gold pl-4 leading-7"><p>Already a patient? Use the link to your own page.{practice.phone ? <> If you can’t find it, <a className="font-semibold underline" href={`tel:${practice.phone}`}>call us</a>.</> : null}</p></div>
        <Link href={pageOf(practice.slug)} className="inline-block text-sm font-semibold underline">Back to {practice.name}</Link>
      </aside>
    </main>
  )
}
