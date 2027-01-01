import { ArrowRight, House, MapPin, Stethoscope } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { Credentials, Experience } from '@/components/public/person'
import { Facts } from '@/components/public/facts'
import { Initials } from '@/components/public/initials'
import { Picture } from '@/components/public/picture'
import { buttonVariants } from '@/components/ui/button'
import { pageOf } from '@/lib/links'
import { found, homeFacts, placeOf, practiceDescription, practiceTitle } from '@/lib/seo'
import { hoursOf, leavePractice, nextTimes, questionsOf, readPractice } from '@/lib/site'
import { clock, shortDay, today } from '@/lib/time'
import { map, PLACE, rupees, whatsapp } from '@/lib/types'

type Props = { params: Promise<{ practice: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const practice = await readPractice((await params).practice)
  if (!practice) return {}
  return found(practice, { title: practiceTitle(practice), description: practiceDescription(practice) })
}

const wrap = 'mx-auto max-w-6xl px-4 sm:px-8'
const heading = 'text-3xl tracking-tight text-balance sm:text-4xl'

export default async function PracticeSite({ params }: Props) {
  const practice = await readPractice((await params).practice)
  if (!practice) return leavePractice((await params).practice)
  const next = await nextTimes(practice, today())
  const people = practice.professionals
  const alone = people.length === 1 ? people[0]! : null
  const book = pageOf(practice.slug, '/book')
  // Problems without a page of their own
  const covered = new Set(practice.topics.map((one) => one.name.toLowerCase()))
  const others = [...new Set(people.flatMap((one) => one.treats))].filter((one) => !covered.has(one.toLowerCase()))
  const portrait = alone?.portrait ?? null
  const cover = portrait ? null : practice.pictures[0]
  const gallery = cover ? practice.pictures.slice(1) : practice.pictures
  const place = people.some((one) => one.title) ? placeOf(practice) : ''
  const both = practice.clinic_address && practice.home_areas.length

  return (
    <main>
      <Facts facts={homeFacts(practice)} />
      <section className="border-b">
        <div className={`${wrap} grid items-center gap-10 py-10 sm:py-16 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-16`}>
          <div>
            <p className="font-semibold text-brand-gold-dark">{alone ? [alone.name !== practice.name ? alone.name : null, alone.title].filter(Boolean).join(', ') : [...new Set(people.map((one) => one.title))].slice(0, 3).join(', ')}{place ? ` in ${place}` : ''}</p>
            <h1 className="mt-3 text-[2.6rem] leading-[1.05] font-bold tracking-[-0.035em] text-balance break-words sm:text-6xl">{practice.tagline ?? practice.name}</h1>
            {practice.about ? <p className="mt-6 max-w-xl text-lg leading-8 text-pretty text-foreground/80">{practice.about}</p> : null}
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={book} className={buttonVariants({ className: 'h-12 px-6 text-base' })}>Book a visit</Link>
              {practice.phone ? <a href={whatsapp(practice.phone, `Hello ${practice.name}, `)} target="_blank" rel="noreferrer" className={buttonVariants({ variant: 'outline', className: 'h-12 px-6 text-base' })}>Ask on WhatsApp</a> : null}
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-7 gap-y-2 text-sm font-medium text-foreground/75">
              {practice.clinic_address ? <li className="flex items-center gap-2"><Stethoscope className="size-4 text-brand-gold-dark" aria-hidden="true" />{both ? 'At the clinic' : 'Visits at the clinic'}</li> : null}
              {practice.home_areas.length ? <li className="flex items-center gap-2"><House className="size-4 text-brand-gold-dark" aria-hidden="true" />{both ? 'Or at your home' : 'Visits at your home'}</li> : null}
            </ul>
          </div>

          <div className={portrait || cover ? 'relative pb-16' : ''}>
            {portrait ? <Picture id={portrait} alt={alone!.name} eager className="aspect-[4/5] max-h-[34rem] w-full rounded-2xl object-top" /> : null}
            {cover ? <Picture id={cover.id} alt={cover.caption || practice.name} eager className="aspect-[5/4] w-full rounded-2xl" /> : null}
            {next ? (
              <div className={`rounded-2xl bg-brand-navy p-5 text-white shadow-[0_24px_60px_-24px_rgba(7,21,34,0.55)] sm:p-6 ${portrait || cover ? 'absolute inset-x-4 bottom-0 sm:inset-x-8' : ''}`}>
                <p className="text-sm text-white/75">Next free for a first visit, {PLACE[next.place].toLowerCase()}, {rupees(next.fee)}</p>
                <ul className="mt-3 grid grid-cols-3 gap-2">
                  {next.times.map((time) => (
                    <li key={time}>
                      <Link href={`${book}?${new URLSearchParams({ with: next.person.id, place: next.place, at: time })}`} className="block rounded-lg border border-white/20 px-2 py-2.5 text-center transition-colors hover:border-brand-gold hover:bg-white/10">
                        <span className="block text-xs text-white/70">{shortDay(time)}</span><span className="font-semibold tabular-nums">{clock(time)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <Link href={book} className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-gold-light hover:underline">All free times <ArrowRight className="size-4" aria-hidden="true" /></Link>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {practice.topics.length || others.length ? (
        <section id="treats" className="scroll-mt-16">
          <div className={`${wrap} grid gap-8 py-16 sm:py-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16`}>
            <div>
              <h2 className={heading}>What {alone ? 'I' : 'we'} treat</h2>
              {practice.topics.length ? <p className="mt-4 max-w-sm leading-7 text-muted-foreground">Read what each one is, what happens at the visits, and when not to wait.</p> : null}
            </div>
            <div>
              <ul className="border-t">
                {practice.topics.map((topic) => (
                  <li key={topic.slug} className="border-b">
                    <Link href={pageOf(practice.slug, `/treats/${topic.slug}`)} className="group flex items-center justify-between gap-6 py-5">
                      <span><span className="block text-xl font-semibold tracking-tight group-hover:underline sm:text-2xl">{topic.name}</span>{topic.summary ? <span className="mt-1 block max-w-lg leading-7 text-muted-foreground">{topic.summary}</span> : null}</span>
                      <ArrowRight className="size-5 shrink-0 text-brand-gold-dark transition-transform group-hover:translate-x-1" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
              {others.length ? <p className="mt-6 leading-8 text-foreground/80">{practice.topics.length ? 'Also: ' : ''}{others.join(', ')}.</p> : null}
            </div>
          </div>
        </section>
      ) : null}

      <section className="bg-brand-ivory">
        <div className={`${wrap} grid items-center gap-12 py-16 sm:py-24 lg:grid-cols-2 lg:gap-20`}>
          <div>
            <h2 className={heading}>You know every date and the full cost before you agree</h2>
            <ol className="mt-8 space-y-6">
              {[
                ['A first visit', 'We talk about the problem, examine you, and tell you what we found.'],
                ['A plan, if you need one', 'You get the days, the times, the fee for each visit and the total. Read it at home, and ask for changes.'],
                ['You accept once', 'Every visit is then booked. No calling each week to find a time.'],
                ['Your own page', 'See your next visit, move one, read your advice and tick off your exercises. There is no app and no password.'],
              ].map(([title, text], index) => (
                <li key={title} className="grid grid-cols-[2.25rem_1fr] gap-3"><span className="text-2xl font-bold text-brand-gold-dark tabular-nums">{index + 1}</span><span><span className="block text-lg font-semibold">{title}</span><span className="mt-0.5 block leading-7 text-foreground/75">{text}</span></span></li>
              ))}
            </ol>
          </div>
          <figure className="mx-auto w-full max-w-md">
            <div className="rounded-2xl border bg-card p-6 shadow-[0_24px_60px_-32px_rgba(7,21,34,0.4)] sm:p-7" aria-hidden="true">
              <p className="text-sm font-semibold text-brand-gold-dark">A plan for you to accept</p>
              <p className="mt-1 text-2xl font-bold tracking-tight">6 visits</p>
              <p className="mt-1 text-muted-foreground">Every Monday and Thursday, 5:00 pm</p>
              <ul className="mt-4 divide-y border-y text-sm">
                {['Mon, week 1', 'Thu, week 1', 'Mon, week 2', 'Thu, week 2', 'Mon, week 3', 'Thu, week 3'].map((day, index) => <li key={day} className="flex justify-between py-2"><span><span className="mr-3 text-muted-foreground tabular-nums">{index + 1}</span>{day}</span><span className="tabular-nums">5:00 pm</span></li>)}
              </ul>
              <p className="mt-5 rounded-lg bg-action py-3 text-center font-semibold text-white">Accept and book all 6</p>
            </div>
            <figcaption className="mt-3 text-center text-sm text-muted-foreground">An example of a plan. Yours depends on the first visit.</figcaption>
          </figure>
        </div>
      </section>

      <section id="people" className="scroll-mt-16">
        <div className={`${wrap} py-16 sm:py-24`}>
          <h2 className={heading}>{alone ? `About ${alone.name}` : 'Who will treat you'}</h2>
          {alone ? (
            <div className="mt-8 grid items-start gap-10 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-16">
              <div className="space-y-8">
                {alone.story ? <p className="max-w-2xl text-lg leading-8 whitespace-pre-line text-foreground/85">{alone.story}</p> : null}
                <Credentials person={alone} />
              </div>
              <Experience lines={alone.experience} />
            </div>
          ) : (
            <ul className="mt-10 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {people.map((one) => (
                <li key={one.id}>
                  <Link href={pageOf(practice.slug, `/people/${one.id}`)} className="group block">
                    {one.portrait ? <Picture id={one.portrait} alt="" className="mb-4 aspect-[4/5] w-full rounded-xl object-top" /> : <Initials name={one.name} className="mb-4 aspect-[4/5] w-full rounded-xl" />}
                    <span className="block text-xl font-semibold group-hover:underline">{one.name}</span>
                    <span className="block font-medium text-brand-gold-dark">{one.title}</span>
                    <span className="mt-1 block text-sm leading-6 text-muted-foreground">{one.qualifications}</span>
                  </Link>
                  <Link href={`${book}?with=${one.id}`} className="mt-3 inline-block text-sm font-semibold underline">Book with {one.name.split(' ').slice(0, 2).join(' ')}</Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {gallery.length ? (
        <section aria-label="Pictures" className={`${wrap} pb-16 sm:pb-24`}>
          <ul className={`grid gap-3 sm:gap-4 ${gallery.length === 1 ? '' : 'grid-cols-2 lg:grid-cols-3'}`}>
            {gallery.map((one, index) => (
              <li key={one.id} className={index === 0 && gallery.length > 2 ? 'col-span-2 row-span-2' : ''}>
                <figure className="flex h-full flex-col"><Picture id={one.id} alt={one.caption} width={one.width} height={one.height} className={`w-full flex-1 rounded-xl ${gallery.length === 1 ? 'aspect-[21/9]' : 'aspect-[4/3]'}`} />{one.caption ? <figcaption className="mt-2 text-sm text-muted-foreground">{one.caption}</figcaption> : null}</figure>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section id="fees" className="scroll-mt-16 border-t">
        <div className={`${wrap} grid gap-8 py-16 sm:py-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16`}>
          <div><h2 className={heading}>Visits and fees</h2><p className="mt-4 max-w-sm leading-7 text-muted-foreground">You pay the clinic directly, after the visit unless your plan says otherwise.</p></div>
          <ul className="divide-y border-y">
            {practice.services.map((service) => (
              <li key={service.id} className="flex flex-wrap items-baseline justify-between gap-x-10 gap-y-2 py-5">
                <div className="min-w-0 flex-1 basis-64"><p className="text-lg font-semibold">{service.name}</p><p className="mt-0.5 max-w-lg leading-7 text-muted-foreground">{service.minutes} minutes.{service.about ? ` ${service.about}` : ''}</p></div>
                <dl className="flex gap-8 tabular-nums">
                  {service.clinic_fee !== null ? <div><dt className="text-sm text-muted-foreground">Clinic</dt><dd className="text-lg font-semibold">{rupees(service.clinic_fee)}</dd></div> : null}
                  {service.home_fee !== null ? <div><dt className="text-sm text-muted-foreground">Home</dt><dd className="text-lg font-semibold">{rupees(service.home_fee)}</dd></div> : null}
                </dl>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="questions" className="scroll-mt-16 border-t">
        <div className={`${wrap} grid gap-8 py-16 sm:py-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16`}>
          <h2 className={heading}>Questions people ask</h2>
          <div className="divide-y border-y">
            {questionsOf(practice).map((one) => (
              <details key={one.question} className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-lg font-semibold [&::-webkit-details-marker]:hidden">{one.question}<span aria-hidden="true" className="text-2xl leading-none font-normal text-brand-gold-dark transition-transform group-open:rotate-45">+</span></summary>
                <p className="max-w-2xl pb-6 leading-7 whitespace-pre-line text-foreground/80">{one.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section id="find-us" className="scroll-mt-16 bg-brand-navy text-white">
        <div className={`${wrap} grid gap-12 py-16 sm:py-24 lg:grid-cols-2 lg:gap-16`}>
          {practice.clinic_address ? (
            <div>
              <h2 className={heading}>Find the clinic</h2>
              <p className="mt-6 flex gap-3 text-lg leading-8"><MapPin className="mt-1.5 size-5 shrink-0 text-brand-gold-light" aria-hidden="true" /><span className="whitespace-pre-line">{practice.clinic_address}</span></p>
              {practice.arrival ? <p className="mt-4 max-w-md leading-7 whitespace-pre-line text-white/75">{practice.arrival}</p> : null}
              <a href={map(practice.clinic_address)} target="_blank" rel="noreferrer" className="mt-6 inline-flex h-11 items-center rounded-lg border border-white/30 px-5 font-semibold hover:bg-white/10">Directions</a>
            </div>
          ) : null}
          {practice.home_areas.length ? (
            <div>
              <h2 className={practice.clinic_address ? 'text-2xl tracking-tight' : heading}>Home visits in</h2>
              <ul className="mt-6 flex flex-wrap gap-2">{practice.home_areas.map((area) => <li key={area} className="rounded-lg border border-white/20 px-3.5 py-2">{area}</li>)}</ul>
            </div>
          ) : null}
          {people.length > 1 ? null : (
            <div className="lg:col-span-2">
              <h2 className="text-2xl tracking-tight">Hours</h2>
              <dl className="mt-4 grid gap-6 sm:grid-cols-2">
                {(['clinic', 'home'] as const).map((place) => { const lines = hoursOf(alone?.hours ?? [], place); return lines.length ? <div key={place}><dt className="text-white/70">{PLACE[place]}</dt>{lines.map((line) => <dd key={line.days} className="leading-8"><span className="font-semibold">{line.days}</span>, {line.text}</dd>)}</div> : null })}
              </dl>
            </div>
          )}
          <div className="border-t border-white/15 pt-10 lg:col-span-2"><p className="max-w-xl text-2xl font-bold tracking-tight text-balance sm:text-3xl">Ready to start? Pick a time that suits you.</p><Link href={book} className={buttonVariants({ className: 'mt-6 h-12 px-6 text-base' })}>Book a visit</Link></div>
        </div>
      </section>
    </main>
  )
}
