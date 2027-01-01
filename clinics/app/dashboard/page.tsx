import { ChevronLeft, ChevronRight, Check } from 'lucide-react'
import Link from 'next/link'

import { buttonVariants } from '@/components/ui/button'
import { Empty, PageTitle, Section } from '@/components/ui/fields'
import { SeenAllButton, SeenButton } from '@/components/visits/seen-button'
import { VisitRow } from '@/components/visits/visit-row'
import { AlertsSwitch } from '@/components/alerts/alerts-switch'
import { RemindList } from '@/components/visits/remind-list'
import { alertPublicKey } from '@/lib/alerts/send'
import { rows, session } from '@/lib/session'
import { addDays, clock, isDay, longDay, noon, shortDay, startOf, today } from '@/lib/time'
import { VISIT, count, rupees, type Patient, type Plan, type Visit } from '@/lib/types'

const KIND: Record<string, string> = {
  booked: 'booked a first visit', accepted: 'accepted the plan', changes: 'asked to change the plan', moved: 'moved a visit', cancelled: 'cancelled a visit', late: 'cancelled late', health: 'filled in the health form',
}

export default async function TodayPage({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const { day: asked } = await searchParams
  const day = isDay(asked) ? asked : today()
  const isToday = day === today()
  const { backend, practice, professionals, mine, isOwner } = await session()

  const [dayResult, updatesResult, waitingResult, unpaidResult, servicesResult, hoursResult, tomorrowResult] = await Promise.all([
    backend.from('visits').select(VISIT).gte('starts_at', startOf(day)).lt('starts_at', startOf(addDays(day, 1))).neq('status', 'cancelled').order('starts_at'),
    backend.from('updates').select('id, patient_id, kind, detail, created_at').is('seen_at', null).order('created_at', { ascending: false }).limit(20),
    backend.from('visits').select(VISIT).eq('status', 'unplaced').order('created_at').limit(50),
    backend.from('visits').select(VISIT).in('status', ['done', 'missed', 'late']).is('paid_at', null).gt('fee', 0).order('starts_at', { ascending: false }).limit(200),
    backend.from('services').select('id').eq('is_active', true).eq('is_first_visit', true).limit(1),
    backend.from('hours').select('id').limit(1),
    backend.from('visits').select(VISIT).gte('starts_at', startOf(addDays(today(), 1))).lt('starts_at', startOf(addDays(today(), 2))).eq('status', 'booked').order('starts_at'),
  ])
  const visits = rows<Visit>(dayResult)
  const updates = rows<{ id: string; patient_id: string; kind: string; detail: string; created_at: string }>(updatesResult)
  const waiting = rows<Visit>(waitingResult)
  const unpaid = rows<Visit>(unpaidResult)
  const tomorrow = isToday ? rows<Visit>(tomorrowResult) : []

  const patientIds = [...new Set([...visits, ...updates, ...waiting, ...unpaid, ...tomorrow].map((one) => one.patient_id))]
  const planIds = [...new Set(visits.flatMap((visit) => visit.plan_id ?? []))]
  const [patients, plans] = await Promise.all([
    patientIds.length ? backend.from('patients').select('id, name, area, phone, link').in('id', patientIds).then(rows<Patient>) : [],
    planIds.length ? backend.from('plans').select('id, visits').in('id', planIds).then(rows<Plan>) : [],
  ])
  const patient = new Map(patients.map((one) => [one.id, one]))
  const total = new Map(plans.map((one) => [one.id, one.visits]))
  const who = new Map(professionals.map((one) => [one.id, one.name]))
  const owed = Map.groupBy(unpaid, (visit) => visit.patient_id)

  const next = isToday ? visits.find((visit) => visit.status === 'booked') : undefined
  const steps = [
    { done: Boolean(mine?.registration || professionals.some((one) => one.registration)), label: 'Your title, qualifications and registration number', href: '/dashboard/settings' },
    { done: Boolean(practice.clinic_address || practice.home_areas.length), label: 'Your clinic’s address, or the areas you visit', href: '/dashboard/settings' },
    { done: Boolean(practice.area && practice.city), label: 'Your area and city, so people nearby can find you on Google', href: '/dashboard/settings' },
    { done: rows(servicesResult).length > 0, label: 'A first visit that new patients can book', href: '/dashboard/settings/services' },
    { done: rows(hoursResult).length > 0, label: 'Your working hours', href: '/dashboard/settings/hours' },
    { done: practice.is_published, label: 'Put your page online', href: '/dashboard/settings' },
  ]

  return (
    <div className="space-y-6">
      <PageTitle
        title={isToday ? 'Today' : longDay(noon(day))}
        aside={
          <div className="flex items-center gap-2">
            {isToday ? null : <Link href="/dashboard" className={buttonVariants({ variant: 'outline', size: 'lg' })}>Today</Link>}
            <Link href={`/dashboard?day=${addDays(day, -1)}`} aria-label="The day before" className={buttonVariants({ variant: 'outline', size: 'icon-lg' })}><ChevronLeft /></Link>
            <Link href={`/dashboard?day=${addDays(day, 1)}`} aria-label="The day after" className={buttonVariants({ variant: 'outline', size: 'icon-lg' })}><ChevronRight /></Link>
          </div>
        }
      >
        {isToday ? `${longDay(new Date())}. ` : ''}
        {next?.starts_at ? `Next is ${patient.get(next.patient_id)?.name ?? 'a patient'} at ${clock(next.starts_at)}.` : visits.length ? count(visits.length, 'visit') : null}
      </PageTitle>

      {isOwner && !practice.is_published && isToday ? (
        <Section title="Get ready for your first patient" about="Patients can book once your page is online.">
          <ol className="divide-y">
            {steps.map((step) => (
              <li key={step.label}>
                <Link href={step.href} className="flex items-center gap-3 px-4 py-3 text-sm hover:bg-muted/60 sm:px-5">
                  <span className={`grid size-5 shrink-0 place-items-center rounded-full border ${step.done ? 'border-brand-navy bg-brand-navy text-white' : 'border-input'}`}>
                    {step.done ? <Check className="size-3" aria-hidden="true" /> : null}
                  </span>
                  <span className={step.done ? 'text-muted-foreground' : 'font-medium'}>{step.label}</span>
                  <span className="sr-only">{step.done ? '(done)' : '(to do)'}</span>
                </Link>
              </li>
            ))}
          </ol>
        </Section>
      ) : null}

      {isToday && alertPublicKey ? <AlertsSwitch publicKey={alertPublicKey} onlyWhenOff /> : null}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
       <div className="space-y-6">
        <Section title={isToday ? 'Visits today' : 'Visits'} aside={<Link href="/dashboard/patients" className="text-sm font-semibold text-brand-gold-dark hover:underline">Book a visit</Link>}>
          {visits.length ? (
            <ul className="divide-y">
              {visits.map((visit) => (
                <VisitRow
                  key={visit.id}
                  visit={visit}
                  patient={patient.get(visit.patient_id)?.name ?? 'Patient'}
                  area={patient.get(visit.patient_id)?.area}
                  total={visit.plan_id ? total.get(visit.plan_id) : undefined}
                  who={professionals.length > 1 ? who.get(visit.professional_id) : undefined}
                />
              ))}
            </ul>
          ) : (
            <Empty>No visits {isToday ? 'today' : 'on this day'}. To book one, open the patient and choose a time.</Empty>
          )}
        </Section>
        {tomorrow.length ? (
          <Section title="Remind tomorrow’s patients" about="Opens WhatsApp with the message ready. You press send.">
            <RemindList reminders={tomorrow.flatMap((visit) => {
              const one = patient.get(visit.patient_id)
              return one ? [{
                id: visit.id, name: one.name, phone: one.phone, link: `/visits/${one.link}`, reminded: Boolean(visit.reminded_at),
                time: `${clock(visit.starts_at!)}, ${visit.place === 'home' ? 'at home' : 'at the clinic'}`,
                message: `Hello ${one.name.split(' ')[0]}, a reminder of your visit with ${who.get(visit.professional_id) ?? practice.name} tomorrow, ${shortDay(visit.starts_at!)}, at ${clock(visit.starts_at!).replace(/\u00a0/g, ' ')}${visit.place === 'home' ? ' at your home' : practice.clinic_address ? `, ${practice.clinic_address.replace(/\s*\n\s*/g, ', ')}` : ''}. To see or change it:`,
              }] : []
            })} />
          </Section>
        ) : null}
       </div>

        {isToday ? (
          <div className="space-y-6">
            {updates.length ? (
              <Section title="New from patients" aside={updates.length > 1 ? <SeenAllButton ids={updates.map((one) => one.id)} /> : undefined}>
                <ul className="divide-y">
                  {updates.map((update) => {
                    const name = patient.get(update.patient_id)?.name ?? 'A patient'
                    return (
                      <li key={update.id} className="flex items-start justify-between gap-3 px-4 py-3 sm:px-5">
                        <Link href={`/dashboard/patients/${update.patient_id}`} className="min-w-0 text-sm leading-6 hover:underline">
                          <strong className="font-semibold">{name}</strong> {KIND[update.kind]}
                          <span className="block break-words text-muted-foreground">{update.detail.replace(/ (am|pm)\b/g, "\u00a0$1")}</span>
                        </Link>
                        <SeenButton id={update.id} about={`${name} ${KIND[update.kind]}`} />
                      </li>
                    )
                  })}
                </ul>
              </Section>
            ) : null}
            {waiting.length ? (
              <Section title="Waiting for a time" about="The patient can choose one on their page, or you can.">
                <ul className="divide-y">
                  {waiting.map((visit) => (
                    <li key={visit.id}>
                      <Link href={`/dashboard/visits/${visit.id}`} className="block px-4 py-3 text-sm leading-6 hover:bg-muted/60 sm:px-5">
                        <strong className="font-semibold">{patient.get(visit.patient_id)?.name}</strong>
                        <span className="block text-muted-foreground">{visit.title}{visit.number ? `, visit ${visit.number}` : ''}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </Section>
            ) : null}
            {owed.size ? (
              <Section title="Not paid yet">
                <ul className="divide-y">
                  {[...owed].map(([id, list]) => (
                    <li key={id}>
                      <Link href={`/dashboard/patients/${id}`} className="flex justify-between gap-3 px-4 py-3 text-sm leading-6 hover:bg-muted/60 sm:px-5">
                        <span className="min-w-0">
                          <strong className="font-semibold">{patient.get(id)?.name}</strong>
                          <span className="block text-muted-foreground">{list.length === 1 ? shortDay(list[0]!.starts_at!) : count(list.length, 'visit')}</span>
                        </span>
                        <span className="font-semibold tabular-nums">{rupees(list.reduce((sum, visit) => sum + visit.fee, 0))}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </Section>
            ) : null}
            {!updates.length && !waiting.length && !owed.size ? (
              <Section title="Nothing waiting">
                <Empty>New bookings, plan answers and unpaid visits appear here.</Empty>
              </Section>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  )
}
