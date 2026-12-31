import { pageOf } from '@/lib/links'
import { notFound } from 'next/navigation'

import { HealthFields } from '@/components/patient/health-fields'
import { PainChart } from '@/components/patient/pain-chart'
import { Exercises } from '@/components/public/exercises'
import { MoveVisit } from '@/components/public/move-visit'
import { buttonVariants } from '@/components/ui/button'
import { Labelled } from '@/components/ui/fields'
import { SaveForm } from '@/components/ui/save-form'
import { createPublicClient } from '@/lib/backend/public'
import type { PatientPage, PatientVisit } from '@/lib/public'
import { acceptPlan, askChange, cancelMyVisit, sendHealth } from '@/lib/public-actions'
import { addDays, clock, longDay, noon, shortDay, today, when } from '@/lib/time'
import { count, counts, map, PLACE, rupees, STATUS } from '@/lib/types'

export const dynamic = 'force-dynamic'
// The link is the key to this page, so it must not reach search engines or other sites
export const metadata = { title: { absolute: 'Your visits' }, robots: 'noindex, nofollow', referrer: 'no-referrer' as const }

export default async function VisitsPage({ params, searchParams }: { params: Promise<{ link: string }>; searchParams: Promise<{ booked?: string }> }) {
  const [{ link }, { booked }] = await Promise.all([params, searchParams])
  if (!/^[0-9a-f]{64}$/.test(link)) notFound()
  const { data, error } = await createPublicClient().rpc('patient_page', { p_link: link })
  if (error) throw new Error(error.message)
  if (!data) notFound()
  const { name, practice, visits, plans, exercises, has_health: hasHealth } = data as PatientPage

  const now = new Date()
  const late = new Date(now.getTime() + practice.late_hours * 3_600_000).toISOString()
  const isComing = (visit: PatientVisit) => visit.status === 'booked' && new Date(visit.starts_at!).getTime() + visit.minutes * 60_000 > now.getTime()
  const waiting = visits.filter((visit) => visit.status === 'unplaced').sort((a, b) => (a.number ?? 0) - (b.number ?? 0))
  const coming = visits.filter(isComing)
  const [next, ...later] = coming
  const past = visits.filter((visit) => !isComing(visit) && visit.status !== 'unplaced').reverse()
  const open = plans.filter((plan) => plan.status === 'sent' || plan.status === 'changes')
  const underway = plans.filter((plan) => plan.status === 'accepted' || plan.status === 'closed')
  const ofPlan = (visit: PatientVisit) => plans.find((plan) => plan.id === visit.plan_id)
  // After each visit, or the whole plan when it is paid in advance
  const owed = visits.filter((visit) => !visit.paid && visit.fee > 0 && (counts(visit.status) || (visit.status !== 'cancelled' && ofPlan(visit)?.pay === 'advance'))).reduce((sum, visit) => sum + visit.fee, 0)
  const pay = practice.upi_id ? `upi://pay?${new URLSearchParams({ pa: practice.upi_id, pn: practice.name, am: String(owed), cu: 'INR' })}` : null
  const latestAdvice = past.find((visit) => visit.advice)

  const change = (visit: PatientVisit) => {
    if (visit.started) return null
    const tooLate = visit.starts_at! < late
    return (
      <div className="mt-4 space-y-3 text-sm">
        {tooLate ? (
          <p className="leading-6">It is less than {count(practice.late_hours, 'hour')} away. To move it, {practice.phone ? <a className="font-semibold underline" href={`tel:${practice.phone}`}>call {practice.phone}</a> : 'call the clinic'}.</p>
        ) : (
          <details><summary className="w-fit cursor-pointer font-semibold underline">Move this visit</summary><div className="mt-4 text-foreground"><MoveVisit key={visit.starts_at} link={link} visit={visit.id} today={today()} phone={practice.phone} /></div></details>
        )}
        <details>
          <summary className="w-fit cursor-pointer font-semibold underline">Cancel this visit</summary>
          <div className="mt-3"><SaveForm action={cancelMyVisit.bind(null, link, visit.id)} submit="Yes, cancel it" variant="outline"><p className="leading-6">{tooLate && visit.fee ? `This is a late cancellation, so the visit counts as used and ${rupees(visit.fee)} is still due.` : 'You won’t be charged for this visit.'}</p></SaveForm></div>
        </details>
      </div>
    )
  }

  return (
    <div className="min-h-dvh">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-4 px-4 py-3.5">
          <p className="min-w-0 truncate font-semibold">{practice.name}</p>
          {practice.phone ? <a href={`tel:${practice.phone}`} className={buttonVariants({ variant: 'outline', className: 'h-10 px-4' })}>Call</a> : null}
        </div>
      </header>
      <main className="mx-auto max-w-2xl space-y-8 px-4 py-8">
        <div>
          <h1 className="text-3xl break-words">{booked && next ? `You’re booked, ${name.split(' ')[0]}` : `Hello ${name.split(' ')[0]}`}</h1>
          {booked ? <p className="mt-2 leading-7">Save this page: bookmark it, or send its link to yourself. It is where you see and change your visits. Anyone with the link can open it, so share it only with people you trust.</p> : null}
        </div>

        {open.map((plan) => (
          <section key={plan.id} className="rounded-2xl border border-brand-gold bg-card p-5 sm:p-7">
            <p className="text-sm font-semibold text-brand-gold-dark">{plan.status === 'sent' ? 'A plan for you to accept' : 'You asked for a change'}</p>
            <h2 className="mt-1 text-2xl break-words">{plan.title}</h2>
            {plan.goal ? <p className="mt-2 leading-7">{plan.goal}</p> : null}
            <p className="mt-4 text-lg font-semibold">{count(plan.visits, 'visit')}, {rupees(plan.fee * plan.visits)} in all</p>
            <p className="leading-7 text-muted-foreground">{plan.minutes} minutes each with {plan.professional}, {PLACE[plan.place].toLowerCase()}. {rupees(plan.fee)} a visit, paid {plan.pay === 'advance' ? 'in advance' : 'after each one'}.</p>
            {plan.status === 'changes' ? <p className="mt-4 rounded-lg bg-accent px-4 py-3 leading-7">You wrote: “{plan.patient_message}”. {practice.name} will send you a new plan here.</p> : null}
            {plan.times ? (
              <>
                <ol className="mt-5 divide-y border-y">
                  {plan.times.map((one) => (
                    <li key={one.number} className="flex justify-between gap-3 py-2.5"><span><span className="mr-3 inline-block w-5 text-right text-sm text-muted-foreground tabular-nums">{one.number}</span>{when(one.starts_at)}</span>{one.is_free ? null : <span className="text-sm text-muted-foreground">You choose a time</span>}</li>
                  ))}
                </ol>
                <p className="mt-4 text-sm leading-6 text-muted-foreground">{plan.times.some((one) => !one.is_free) ? 'Some of these times have been taken. After you accept, you choose another time for those. ' : ''}You can move or cancel any visit up to {count(practice.late_hours, 'hour')} before. After that, it counts as used. If you stop early, you don’t pay for visits that are cancelled in time.</p>
                <div className="mt-5 space-y-4">
                  <SaveForm action={acceptPlan.bind(null, link, plan.id)} submit={plan.visits === 1 ? 'Accept and book it' : `Accept and book all ${plan.visits}`} />
                  <details><summary className="w-fit cursor-pointer text-sm font-semibold underline">Ask for a change</summary><div className="mt-3"><SaveForm action={askChange.bind(null, link, plan.id)} submit="Send" variant="outline"><Labelled label="What should be different?"><textarea name="message" rows={3} required minLength={2} maxLength={600} placeholder="Evenings suit me better" /></Labelled></SaveForm></div></details>
                </div>
              </>
            ) : null}
          </section>
        ))}

        {waiting.map((visit) => (
          <section key={visit.id} className="rounded-2xl border border-brand-gold bg-card p-5 sm:p-7">
            <h2 className="text-xl">Choose a time for {visit.number ? `visit ${visit.number}` : 'your visit'}</h2>
            <p className="mt-1 mb-5 leading-7 text-muted-foreground">{visit.title}, {visit.minutes} minutes with {visit.professional}, {PLACE[visit.place].toLowerCase()}.</p>
            <MoveVisit link={link} visit={visit.id} today={today()} phone={practice.phone} />
          </section>
        ))}

        {next ? (
          <section className="rounded-2xl bg-brand-navy p-5 text-white sm:p-7">
            <p className="text-sm font-semibold text-brand-gold-light">Next visit</p>
            <h2 className="mt-1 text-2xl sm:text-3xl">{longDay(next.starts_at!)}, {clock(next.starts_at!)}</h2>
            <p className="mt-2 leading-7 text-white/80">{next.title}{next.number ? `, visit ${next.number} of ${ofPlan(next)?.visits}` : ''}. {next.minutes} minutes with {next.professional}, {PLACE[next.place].toLowerCase()}.{next.fee ? ` ${rupees(next.fee)}${next.paid ? ', paid' : ''}.` : ''}</p>
            {next.place === 'clinic' && practice.clinic_address ? <p className="mt-2 leading-7 text-white/80">{practice.clinic_address}. <a className="font-semibold text-white underline" href={map(practice.clinic_address)} target="_blank" rel="noreferrer">Directions</a>{practice.arrival ? <span className="mt-1 block text-sm leading-6 whitespace-pre-line">{practice.arrival}</span> : null}</p> : null}
            {next.code ? <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1"><span className="rounded-lg bg-white/10 px-3 py-1.5 text-2xl font-semibold tracking-[0.2em] tabular-nums">{next.code}</span><span className="text-sm leading-6 text-white/80">Say this code when {next.professional.split(' ')[0]} arrives.</span></p> : null}
            <div className="[&_details>div]:rounded-xl [&_details>div]:bg-card [&_details>div]:p-4 [&_details>div]:text-foreground">{change(next)}</div>
          </section>
        ) : null}

        {!next && !open.length && !waiting.length ? <p className="leading-7">You have no visits coming up.{practice.slug ? <> <a href={pageOf(practice.slug)} className="font-semibold underline">Book one with {practice.name}</a>.</> : null}</p> : null}

        {!hasHealth && (coming.length || open.length) ? (
          <section className="rounded-2xl border bg-card p-5 sm:p-7">
            <h2 className="text-xl">Before your visit</h2>
            <p className="mt-1 leading-7 text-muted-foreground">Tell {practice.name} about your health, so that the visit starts sooner. Only the people who treat you can read it.</p>
            <details className="mt-3"><summary className="w-fit cursor-pointer font-semibold underline">Fill in the health form</summary><div className="mt-5"><SaveForm action={sendHealth.bind(null, link)} submit="Send"><HealthFields /></SaveForm></div></details>
          </section>
        ) : null}

        {exercises.length ? (
          <section>
            <h2 className="text-xl">Your exercises at home</h2>
            <Exercises link={link} exercises={exercises} days={Array.from({ length: 7 }, (_, index) => { const day = addDays(today(), index - 6); return { day, letter: shortDay(noon(day)).slice(0, 1) } })} />
            <p className="mt-2 text-sm leading-6 text-muted-foreground">Stop and call {practice.name} if an exercise makes the pain clearly worse.</p>
          </section>
        ) : null}

        {owed > 0 ? (
          <section className="rounded-2xl border bg-card p-5 sm:p-7">
            <h2 className="text-xl">{rupees(owed)} to pay</h2>
            <p className="mt-1 leading-7 text-muted-foreground">You pay {practice.name} directly, by UPI or in person. They mark it as paid here.</p>
            {pay ? <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2"><a href={pay} className={buttonVariants({ className: 'h-11 px-4 sm:hidden' })}>Pay by UPI</a><span className="text-sm break-all">UPI ID: <strong className="select-all">{practice.upi_id}</strong></span></div> : null}
          </section>
        ) : null}

        {latestAdvice ? <section className="border-l-2 border-brand-gold pl-4"><h2 className="text-base">Advice from {latestAdvice.professional}</h2><p className="mt-1 leading-7 break-words whitespace-pre-line">{latestAdvice.advice}</p></section> : null}

        {underway.map((plan) => {
          const own = visits.filter((visit) => visit.plan_id === plan.id)
          const done = own.filter((visit) => visit.status === 'done')
          const points = done.flatMap((visit) => (visit.score != null && visit.starts_at ? [{ at: visit.starts_at, score: visit.score }] : []))
          return (
            <section key={plan.id}>
              <h2 className="text-xl break-words">{plan.title}</h2>
              <div className="mt-3 flex gap-1" aria-hidden="true">{Array.from({ length: plan.visits }, (_, i) => <span key={i} className={`h-2 flex-1 rounded-full ${i < done.length ? 'bg-brand-gold' : 'bg-border'}`} />)}</div>
              <p className="mt-2 leading-7">{done.length} of {count(plan.visits, 'visit')} done{plan.status === 'closed' ? '. This plan has ended' : ''}.</p>
              {points.length > 1 ? <div className="mt-4 rounded-2xl border bg-card p-4"><PainChart points={points} /></div> : null}
              {plan.closing_advice ? <p className="mt-2 rounded-lg bg-accent px-4 py-3 leading-7 break-words whitespace-pre-line">{plan.closing_advice}</p> : null}
            </section>
          )
        })}

        {later.length ? (
          <section>
            <h2 className="text-xl">After that</h2>
            <ul className="mt-2 divide-y rounded-2xl border bg-card">
              {later.map((visit) => (
                <li key={visit.id}><details><summary className="flex cursor-pointer list-none justify-between gap-3 px-5 py-4 [&::-webkit-details-marker]:hidden"><span><span className="font-semibold">{when(visit.starts_at!)}</span><span className="block text-sm text-muted-foreground">{visit.title}{visit.number ? `, visit ${visit.number}` : ''}, {PLACE[visit.place].toLowerCase()}</span></span><span className="self-center text-sm font-semibold underline">Change</span></summary><div className="px-5 pb-5">{change(visit)}</div></details></li>
              ))}
            </ul>
          </section>
        ) : null}

        {past.length ? (
          <section>
            <h2 className="text-xl">Before</h2>
            <ul className="mt-2 divide-y rounded-2xl border bg-card">
              {past.map((visit) => (
                <li key={visit.id} className="px-5 py-4">
                  <p className="flex justify-between gap-3"><span className="font-semibold">{visit.starts_at ? shortDay(visit.starts_at) : visit.title}</span><span className="text-sm text-muted-foreground">{visit.status === 'booked' ? 'Waiting for the clinic’s notes' : visit.status === 'missed' ? 'Missed' : STATUS[visit.status]}{visit.paid ? ', paid' : ''}</span></p>
                  <p className="text-sm text-muted-foreground">{visit.title}</p>
                  {visit.receipt ? <a href={`/visits/${link}/receipt/${visit.id}`} className="mt-1 inline-block text-sm font-semibold underline">Receipt</a> : null}
                  {visit.advice ? <p className="mt-1 text-sm leading-6 break-words whitespace-pre-line">{visit.advice}</p> : null}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </main>
    </div>
  )
}
