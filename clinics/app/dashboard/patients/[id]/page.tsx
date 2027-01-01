import { Phone } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { movePlan, saveExercise, saveHealth, stopExercise, bookVisit, closePlan, joinPatients, newPatientLink, savePatient, setPlanPaid } from '@/app/dashboard/actions'
import { CopyLink } from '@/components/copy-link'
import { HealthFields } from '@/components/patient/health-fields'
import { PainChart } from '@/components/patient/pain-chart'
import { RemoveButton } from '@/components/remove-button'
import { PatientFields } from '@/components/patient-fields'
import { buttonVariants } from '@/components/ui/button'
import { Empty, Labelled, PageTitle, Section } from '@/components/ui/fields'
import { Input } from '@/components/ui/input'
import { SaveForm } from '@/components/ui/save-form'
import { rows, session } from '@/lib/session'
import { addDays, fromMinutes, shortDay, today, WEEKDAYS, when } from '@/lib/time'
import { VISIT, count, counts, PLACE, rupees, STATUS, type Exercise, type Health, type Note, type Patient, type Plan, type Service, type Visit } from '@/lib/types'

const PLAN: Record<Plan['status'], string> = { sent: 'Waiting for the patient', changes: 'The patient asked for a change', accepted: 'Under way', closed: 'Ended', withdrawn: 'Replaced or taken back' }

export default async function PatientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const { backend, practice, arranges, mine, readsNotes } = await session()
  const patient = rows<Patient>(await backend.from('patients').select('*').eq('id', id))[0]
  if (!patient) notFound()

  const [visitsResult, plansResult, servicesResult, sameResult] = await Promise.all([
    backend.from('visits').select(VISIT).eq('patient_id', id).order('starts_at', { ascending: false, nullsFirst: false }).limit(300),
    backend.from('plans').select('*').eq('patient_id', id).neq('status', 'withdrawn').order('created_at', { ascending: false }),
    backend.from('services').select('*').eq('is_active', true).order('created_at'),
    backend.from('patients').select('id, name, created_at').ilike('phone', `%${patient.phone.slice(-10)}`).neq('id', id),
  ])
  const visits = rows<Visit>(visitsResult)
  const plans = rows<Plan>(plansResult)
  const services = rows<Service>(servicesResult)
  const same = rows<Patient>(sameResult)
  const done = visits.filter((visit) => visit.status === 'done').map((visit) => visit.id)
  const notes = new Map((readsNotes && done.length ? await backend.from('visit_notes').select('*').in('visit_id', done).then(rows<Note>) : []).map((note) => [note.visit_id, note]))
  const [healthResult, exercisesResult] = readsNotes ? await Promise.all([
    backend.from('health').select('*').eq('patient_id', id),
    backend.from('exercises').select('id, name, how, often, video, is_active').eq('patient_id', id).eq('is_active', true).order('created_at'),
  ]) : []
  const health = healthResult ? rows<Health>(healthResult)[0] : undefined
  const exercises = exercisesResult ? rows<Exercise>(exercisesResult) : []
  const ticked = Map.groupBy(exercises.length ? rows<{ exercise_id: string; day: string }>(await backend.from('exercise_days').select('exercise_id, day').in('exercise_id', exercises.map((one) => one.id)).gt('day', addDays(today(), -7))) : [], (one) => one.exercise_id)
  const now = new Date().toISOString()
  const coming = visits.filter((visit) => visit.status === 'unplaced' || (visit.status === 'booked' && visit.starts_at! >= now)).reverse()
  const past = visits.filter((visit) => !coming.includes(visit))

  return (
    <div className="space-y-6">
      <Link href="/dashboard/patients" className="inline-block text-sm font-semibold text-brand-gold-dark hover:underline">Back to patients</Link>
      <PageTitle
        title={patient.name}
        aside={
          <div className="flex flex-wrap gap-2">
            <a href={`tel:${patient.phone}`} className={buttonVariants({ variant: 'outline', className: 'h-10 px-4' })}><Phone aria-hidden="true" />{patient.phone}</a>
            {arranges.length ? <a href="#book" className={buttonVariants({ variant: 'outline', className: 'h-10 px-4 lg:hidden' })}>Book a visit</a> : null}
            {readsNotes && arranges.length ? <Link href={`/dashboard/patients/${id}/plan`} className={buttonVariants({ className: 'h-10 px-4' })}>Make a treatment plan</Link> : null}
          </div>
        }
      />

      {same.map((other) => (
        <div key={other.id} className="space-y-3 rounded-xl border border-brand-gold bg-accent/50 p-4 text-sm leading-6 sm:p-5">
          <p>
            <Link href={`/dashboard/patients/${other.id}`} className="font-semibold underline">{other.name}</Link> has the same phone number, added on {shortDay(other.created_at)}. Is it the same person?
          </p>
          <SaveForm
            action={joinPatients.bind(null, other.created_at < patient.created_at ? other.id : id, other.created_at < patient.created_at ? id : other.id)}
            submit="Join the two records"
            variant="outline"
            confirm="All visits and plans move to the older record, and this can’t be undone. Check with the patient first. The newer record’s link stops working, so send them the older record’s link."
          />
        </div>
      ))}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          {plans.map((plan) => {
            const own = visits.filter((visit) => visit.plan_id === plan.id)
            const finished = own.filter((visit) => visit.status === 'done').length
            const points = own.flatMap((visit) => { const score = notes.get(visit.id)?.score; return score != null && visit.starts_at ? [{ at: visit.starts_at, score }] : [] }).reverse()
            const left = own.filter((visit) => !visit.started_at && (visit.status === 'unplaced' || (visit.status === 'booked' && visit.starts_at! > now))).length
            const unpaid = own.filter((visit) => visit.status !== 'cancelled' && !visit.paid_at).reduce((sum, visit) => sum + visit.fee, 0)
            const may = readsNotes && arranges.some((one) => one.id === plan.professional_id)
            return (
              <Section key={plan.id} title={plan.title} about={PLAN[plan.status]}>
                <div className="space-y-4 p-4 text-sm leading-6 sm:p-5">
                  {plan.goal ? <p>{plan.goal}</p> : null}
                  <p className="text-muted-foreground">{count(plan.visits, 'visit')} of {plan.minutes} minutes, {PLACE[plan.place].toLowerCase()}, {rupees(plan.fee)} each. {rupees(plan.fee * plan.visits)} in all{plan.pay === 'advance' ? ', paid in advance' : ''}.</p>
                  {plan.status === 'changes' ? (
                    <div className="rounded-lg bg-accent px-3 py-2.5">
                      <p className="break-words">“{plan.patient_message}”</p>
                      {may ? <Link href={`/dashboard/patients/${id}/plan?from=${plan.id}`} className="mt-1 inline-block font-semibold underline">Change the plan</Link> : null}
                    </div>
                  ) : null}
                  {plan.status === 'accepted' || plan.status === 'closed' ? (
                    <div>
                      <div className="flex gap-1" aria-hidden="true">
                        {Array.from({ length: plan.visits }, (_, i) => <span key={i} className={`h-2 flex-1 rounded-full ${i < finished ? 'bg-brand-navy' : 'bg-border'}`} />)}
                      </div>
                      <p className="mt-2">{finished} of {count(plan.visits, 'visit')} done.</p>
                      {points.length > 1 ? <div className="mt-4"><PainChart points={points} /></div> : null}
                    </div>
                  ) : null}
                  {plan.status === 'sent' ? <p>Send them their page, so they can accept it. Nothing is in your diary until they do.</p> : null}
                  {plan.status === 'accepted' && plan.pay === 'advance' && unpaid > 0 ? (
                    <SaveForm action={setPlanPaid.bind(null, plan.id)} submit={`Mark ${rupees(unpaid)} as paid`}><input type="hidden" name="by" value="upi" /></SaveForm>
                  ) : null}
                  {plan.status === 'accepted' && left > 0 && arranges.some((one) => one.id === plan.professional_id) ? (
                    <details>
                      <summary className="cursor-pointer font-semibold">Move the {left === 1 ? 'last visit' : `${left} visits left`} to other days</summary>
                      <div className="mt-3">
                        <SaveForm action={movePlan.bind(null, plan.id)} submit="Move them" variant="outline">
                          <fieldset><legend className="mb-1.5 font-semibold">Days</legend><div className="flex flex-wrap gap-x-5 gap-y-1">{WEEKDAYS.map((name, index) => <label key={name} className="flex items-center gap-2 leading-8"><input type="checkbox" name="weekday" value={index + 1} defaultChecked={plan.weekdays.includes(index + 1)} />{name.slice(0, 3)}</label>)}</div></fieldset>
                          <div className="grid gap-3 sm:grid-cols-3">
                            <Labelled label="Time"><Input name="time" type="time" step={300} required defaultValue={fromMinutes(plan.starts)} /></Labelled>
                            <Labelled label="Repeat"><select name="every" defaultValue={plan.every_weeks}><option value={1}>Every week</option><option value={2}>Every 2 weeks</option><option value={3}>Every 3 weeks</option><option value={4}>Every 4 weeks</option></select></Labelled>
                            <Labelled label="Starting from"><Input name="first" type="date" required min={today()} defaultValue={addDays(today(), 1)} /></Labelled>
                          </div>
                        </SaveForm>
                      </div>
                    </details>
                  ) : null}
                  {may && plan.status !== 'closed' ? (
                    <details>
                      <summary className="cursor-pointer font-semibold">{plan.status === 'accepted' ? 'End the plan' : 'Take the plan back'}</summary>
                      <div className="mt-3">
                        <SaveForm action={closePlan.bind(null, plan.id)} submit={plan.status === 'accepted' ? 'End it' : 'Take it back'} variant="outline">
                          {plan.status === 'accepted' ? (
                            <>
                              <p>Visits still to come are cancelled and not charged.</p>
                              <Labelled label="Advice for afterwards" hint="The patient sees this on their page."><textarea name="advice" rows={3} maxLength={1000} /></Labelled>
                            </>
                          ) : null}
                        </SaveForm>
                      </div>
                    </details>
                  ) : null}
                </div>
              </Section>
            )
          })}

          {readsNotes ? (
            <Section title="Health background" about={health ? `${health.from_patient ? 'Filled in by the patient' : 'Last changed'} on ${shortDay(health.updated_at)}. Reception can’t read this.` : 'The patient can fill this in on their page. Reception can’t read it.'}>
              {health ? <dl className="grid gap-x-8 gap-y-4 p-4 text-sm leading-6 sm:grid-cols-2 sm:p-5">{[['Illnesses and operations', health.conditions], ['Medicines', health.medicines], ['Allergies', health.allergies], ['Anything else', health.other], ['In an emergency', health.contact]].map(([label, value]) => <div key={label}><dt className="text-muted-foreground">{label}</dt><dd className={`break-words whitespace-pre-line ${label === 'Allergies' && value ? 'font-semibold text-destructive' : 'font-medium'}`}>{value || 'Nothing entered'}</dd></div>)}</dl> : null}
              <details className={health ? 'border-t' : ''}><summary className="cursor-pointer px-4 py-3.5 text-sm font-semibold sm:px-5">{health ? 'Change it' : 'Fill it in with the patient'}</summary><div className="border-t p-4 sm:p-5"><SaveForm action={saveHealth.bind(null, id)} submit="Save"><HealthFields health={health} /></SaveForm></div></details>
            </Section>
          ) : null}

          {readsNotes ? (
            <Section title="Exercises at home" about="The patient sees these on their page and ticks them off each day.">
              {exercises.length ? (
                <ul className="divide-y">
                  {exercises.map((one) => (
                    <li key={one.id} className="flex items-start gap-2 pr-2">
                      <details className="min-w-0 flex-1">
                        <summary className="cursor-pointer px-4 py-3 text-sm leading-6 sm:px-5"><span className="font-semibold">{one.name}</span><span className="block text-muted-foreground">{[one.often, `done on ${count(ticked.get(one.id)?.length ?? 0, 'day')} of the last 7`].filter(Boolean).join(', ')}</span></summary>
                        <div className="px-4 pb-5 sm:px-5"><ExerciseForm patient={id} exercise={one} /></div>
                      </details>
                      <span className="pt-2"><RemoveButton action={stopExercise.bind(null, one.id)} label={`Stop ${one.name}`} /></span>
                    </li>
                  ))}
                </ul>
              ) : null}
              <details className={exercises.length ? 'border-t' : ''}><summary className="cursor-pointer px-4 py-3.5 text-sm font-semibold sm:px-5">Add an exercise</summary><div className="border-t p-4 sm:p-5"><ExerciseForm patient={id} /></div></details>
            </Section>
          ) : null}

          <Section title="Coming up">
            {coming.length ? (
              <ul className="divide-y">
                {coming.map((visit) => (
                  <li key={visit.id}>
                    <Link href={`/dashboard/visits/${visit.id}`} className="flex justify-between gap-4 px-4 py-3 text-sm leading-6 hover:bg-muted/60 sm:px-5">
                      <span className="font-semibold">{visit.starts_at ? when(visit.starts_at) : 'Needs a time'}</span>
                      <span className="text-right text-muted-foreground">{visit.title}{visit.number ? `, visit ${visit.number}` : ''}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>Nothing booked.</Empty>
            )}
          </Section>

          {past.length ? (
            <Section title="History">
              <ul className="divide-y">
                {past.map((visit) => {
                  const note = notes.get(visit.id)
                  return (
                    <li key={visit.id}>
                      <Link href={`/dashboard/visits/${visit.id}`} className="block px-4 py-3 text-sm leading-6 hover:bg-muted/60 sm:px-5">
                        <span className="flex justify-between gap-4">
                          <span className="font-semibold">{visit.starts_at ? when(visit.starts_at) : visit.title}</span>
                          <span className="text-right text-muted-foreground">
                            {visit.status === 'booked' ? 'Not finished' : STATUS[visit.status]}
                            {counts(visit.status) && visit.fee > 0 ? (visit.paid_at ? ', paid' : `, ${rupees(visit.fee)} not paid`) : ''}
                          </span>
                        </span>
                        <span className="block text-muted-foreground">{visit.title}{note?.score != null ? `, pain ${note.score} of 10` : ''}</span>
                        {note?.note ? <span className="mt-1 line-clamp-3 break-words whitespace-pre-line">{note.note}</span> : null}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </Section>
          ) : null}
        </div>

        <div className="space-y-6">
          <Section title="Their own page" about="Visits, plans and advice, without a password.">
            <div className="space-y-4 p-4 sm:p-5">
              <CopyLink path={`/visits/${patient.link}`} phone={patient.phone} message={`Hello ${patient.name.split(' ')[0]}, here are your visits with ${practice.name}:`} />
              <details className="text-sm">
                <summary className="cursor-pointer text-muted-foreground">Did it reach the wrong person?</summary>
                <div className="mt-3"><SaveForm action={newPatientLink.bind(null, id)} submit="Make a new link" variant="outline" /></div>
              </details>
            </div>
          </Section>

          {arranges.length ? (
            <div id="book" className="scroll-mt-20"><Section title="Book a visit">
              <div className="p-4 sm:p-5">
                {services.length ? (
                  <SaveForm action={bookVisit.bind(null, id)} submit="Book" clear>
                    <Labelled label="Service">
                      <select name="service" required>
                        {services.flatMap((service) =>
                          (['clinic', 'home'] as const).flatMap((place) => {
                            const fee = place === 'clinic' ? service.clinic_fee : service.home_fee
                            return fee === null ? [] : <option key={service.id + place} value={`${service.id} ${place}`}>{service.name}, {PLACE[place].toLowerCase()}, {rupees(fee)}</option>
                          }),
                        )}
                      </select>
                    </Labelled>
                    {arranges.length > 1 ? (
                      <Labelled label="With"><select name="professional" defaultValue={mine?.id}>{arranges.map((one) => <option key={one.id} value={one.id}>{one.name}</option>)}</select></Labelled>
                    ) : (
                      <input type="hidden" name="professional" value={arranges[0]!.id} />
                    )}
                    <div className="grid grid-cols-2 gap-3">
                      <Labelled label="Day"><Input name="day" type="date" min={today()} required /></Labelled>
                      <Labelled label="Time"><Input name="time" type="time" step={300} required /></Labelled>
                    </div>
                    <Labelled label="Reason (optional)"><Input name="reason" maxLength={600} /></Labelled>
                  </SaveForm>
                ) : (
                  <p className="text-sm leading-6 text-muted-foreground">Add a service first, in <Link href="/dashboard/settings/services" className="font-semibold underline">Settings</Link>.</p>
                )}
              </div>
            </Section></div>
          ) : null}

          <Section title="Details">
            <div className="p-4 sm:p-5"><SaveForm action={savePatient.bind(null, id)} submit="Save details" variant="outline"><PatientFields patient={patient} areas={practice.home_areas} /></SaveForm></div>
          </Section>
        </div>
      </div>
    </div>
  )
}

function ExerciseForm({ patient, exercise }: { patient: string; exercise?: Exercise }) {
  return (
    <SaveForm action={saveExercise.bind(null, patient, exercise?.id ?? null)} submit={exercise ? 'Save' : 'Add'} variant="outline" clear={!exercise}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Labelled label="Name"><Input name="name" required maxLength={100} defaultValue={exercise?.name} placeholder="Heel slides" /></Labelled>
        <Labelled label="How often"><Input name="often" maxLength={80} defaultValue={exercise?.often} placeholder="10 times, twice a day" /></Labelled>
      </div>
      <Labelled label="How to do it"><textarea name="how" rows={3} maxLength={800} defaultValue={exercise?.how} /></Labelled>
      <Labelled label="Video link (optional)"><Input name="video" type="url" maxLength={300} defaultValue={exercise?.video ?? ''} placeholder="https://" /></Labelled>
    </SaveForm>
  )
}
