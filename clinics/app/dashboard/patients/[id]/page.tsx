import { Phone } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { bookVisit, closePlan, joinPatients, newPatientLink, savePatient, setPlanPaid } from '@/app/dashboard/actions'
import { CopyLink } from '@/components/copy-link'
import { PatientFields } from '@/components/patient-fields'
import { buttonVariants } from '@/components/ui/button'
import { Empty, Labelled, PageTitle, Section } from '@/components/ui/fields'
import { Input } from '@/components/ui/input'
import { SaveForm } from '@/components/ui/save-form'
import { rows, session } from '@/lib/session'
import { shortDay, today, when } from '@/lib/time'
import { VISIT, count, counts, PLACE, rupees, STATUS, type Note, type Patient, type Plan, type Service, type Visit } from '@/lib/types'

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
            const scores = own.flatMap((visit) => notes.get(visit.id)?.score ?? []).reverse()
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
                      <p className="mt-2">{finished} of {count(plan.visits, 'visit')} done{scores.length > 1 ? `. Pain went from ${scores[0]} to ${scores.at(-1)} of 10` : ''}.</p>
                    </div>
                  ) : null}
                  {plan.status === 'sent' ? <p>Send them their page, so they can accept it. Nothing is in your diary until they do.</p> : null}
                  {plan.status === 'accepted' && plan.pay === 'advance' && unpaid > 0 ? (
                    <SaveForm action={setPlanPaid.bind(null, plan.id)} submit={`Mark ${rupees(unpaid)} as paid`}><input type="hidden" name="by" value="upi" /></SaveForm>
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
            <Section title="Book a visit">
              <div className="p-4 sm:p-5">
                {services.length ? (
                  <SaveForm action={bookVisit.bind(null, id)} submit="Book">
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
            </Section>
          ) : null}

          <Section title="Details">
            <div className="p-4 sm:p-5"><SaveForm action={savePatient.bind(null, id)} submit="Save details" variant="outline"><PatientFields patient={patient} areas={practice.home_areas} /></SaveForm></div>
          </Section>
        </div>
      </div>
    </div>
  )
}
