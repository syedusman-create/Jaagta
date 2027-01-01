import { CopyLink } from '@/components/copy-link'
import { MessageCircle, Navigation, Phone } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { cancelVisit, finishVisit, missVisit, moveVisit, setPaid, startVisit } from '@/app/dashboard/actions'
import { buttonVariants } from '@/components/ui/button'
import { Labelled, PageTitle, Section } from '@/components/ui/fields'
import { Input } from '@/components/ui/input'
import { SaveForm } from '@/components/ui/save-form'
import { rows, session } from '@/lib/session'
import { clock, dayOf, fromMinutes, shortDay, today, when } from '@/lib/time'
import { PAID, VISIT, count, map, PLACE, rupees, STATUS, whatsapp, type Note, type Patient, type Plan, type Visit } from '@/lib/types'

const big = buttonVariants({ variant: 'outline', className: 'h-11 px-4' })

export default async function VisitPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const { backend, practice, professionals, readsNotes, arranges } = await session()
  const visit = rows<Visit>(await backend.from('visits').select(VISIT).eq('id', id))[0]
  if (!visit) notFound()

  const [patientResult, planResult, visitsResult, nextResult] = await Promise.all([
    backend.from('patients').select('*').eq('id', visit.patient_id),
    visit.plan_id ? backend.from('plans').select('*').eq('id', visit.plan_id) : { data: [], error: null },
    backend.from('visits').select('id, starts_at, number, title').eq('patient_id', visit.patient_id).eq('status', 'done').order('starts_at', { ascending: false }).limit(10),
    backend.from('visits').select('id, starts_at').eq('patient_id', visit.patient_id).eq('status', 'booked').gte('starts_at', new Date().toISOString()).neq('id', id).order('starts_at').limit(1),
  ])
  const patient = rows<Patient>(patientResult)[0]
  if (!patient) notFound()
  const plan = rows<Plan>(planResult)[0]
  const following = rows<Visit>(nextResult)[0]
  const earlier = rows<Visit>(visitsResult).filter((one) => one.id !== id && (!visit.starts_at || one.starts_at! < visit.starts_at)).slice(0, 3)
  const noteIds = [id, ...earlier.map((one) => one.id)]
  const notes = new Map((readsNotes ? await backend.from('visit_notes').select('*').in('visit_id', noteIds).then(rows<Note>) : []).map((note) => [note.visit_id, note]))
  const note = notes.get(id)

  const day = visit.starts_at ? dayOf(visit.starts_at) : null
  const begun = Boolean(visit.started_at)
  const isDue = day !== null && day <= today()
  const canFinish = readsNotes && (visit.status === 'done' || (visit.status === 'booked' && isDue && begun))
  const canArrange = (visit.status === 'booked' || visit.status === 'unplaced' || visit.status === 'missed') && !begun
  const who = professionals.find((one) => one.id === visit.professional_id)?.name

  return (
    <div className="space-y-6">
      <Link href={day ? `/dashboard?day=${day}` : '/dashboard'} className="inline-block text-sm font-semibold text-brand-gold-dark hover:underline">
        {day ? `Back to ${day === today() ? 'today' : shortDay(visit.starts_at!)}` : 'Back to today'}
      </Link>
      <PageTitle title={patient.name}>
        <p className="text-base text-foreground">
          {visit.starts_at ? when(visit.starts_at) : 'No time yet'}, {visit.minutes} minutes, {PLACE[visit.place].toLowerCase()}
        </p>
        <p className="mt-1">
          {visit.title}
          {plan && visit.number ? `, visit ${visit.number} of ${plan.visits}` : ''}
          {professionals.length > 1 && who ? `, with ${who}` : ''}. <strong className="font-semibold text-foreground">{visit.status === 'booked' && begun ? 'Started' : STATUS[visit.status]}</strong>
        </p>
      </PageTitle>

      <div className="flex flex-wrap gap-2">
        <a href={`tel:${patient.phone}`} className={big}><Phone aria-hidden="true" />Call</a>
        <a href={whatsapp(patient.phone, visit.place === 'home' && day === today() ? `Hello, this is ${practice.name}. I am on my way to your visit at ${clock(visit.starts_at!)}.` : `Hello, this is ${practice.name}.`)} target="_blank" rel="noreferrer" className={big}>
          <MessageCircle aria-hidden="true" />{visit.place === 'home' && day === today() ? 'Say “on my way”' : 'WhatsApp'}
        </a>
        {visit.place === 'home' && patient.address ? (
          <a href={map(`${patient.address}, ${patient.area ?? ''}`)} target="_blank" rel="noreferrer" className={big}><Navigation aria-hidden="true" />Directions</a>
        ) : null}
        <Link href={`/dashboard/patients/${patient.id}`} className={big}>Patient record</Link>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          {visit.reason ? (
            <Section title="Why they booked"><p className="px-4 py-4 text-sm leading-6 break-words whitespace-pre-line sm:px-5">{visit.reason}</p></Section>
          ) : null}

          {visit.status === 'booked' && !begun ? (
            <Section title="Start the visit" about={isDue ? undefined : 'You can start it on the day.'}>
              {isDue ? (
                <div className="space-y-5 p-4 sm:p-5">
                  <SaveForm action={startVisit.bind(null, id)} submit="Start">
                    {visit.place === 'home' ? (
                      <Labelled label="Code from the patient" hint="It is on their page, and shows that you were there. Leave it empty if they can’t find it." className="max-w-xs">
                        <Input name="code" inputMode="numeric" maxLength={4} autoComplete="off" />
                      </Labelled>
                    ) : null}
                  </SaveForm>
                  {visit.starts_at! < new Date().toISOString() ? <SaveForm action={missVisit.bind(null, id)} submit="Patient was not there" variant="outline" confirm="This counts as a used visit, so it has to be paid. You can still move it to another time afterwards." /> : null}
                </div>
              ) : null}
            </Section>
          ) : null}

          {canFinish ? (
            <Section title="Visit notes" about={visit.status === 'done' ? undefined : 'Saving them finishes the visit.'}>
              <div className="p-4 sm:p-5">
                <SaveForm action={finishVisit.bind(null, id)} submit={visit.status === 'done' ? 'Save changes' : 'Finish the visit'}>
                  <Labelled label="Your notes" hint="Only professionals here can read these.">
                    <textarea name="note" rows={5} maxLength={4000} defaultValue={note?.note} />
                  </Labelled>
                  <Labelled label="Advice for the patient" hint="They see this on their page.">
                    <textarea name="advice" rows={3} maxLength={1000} defaultValue={note?.advice} />
                  </Labelled>
                  <Labelled label="Pain today, 0 to 10" hint="Optional. It shows progress over the plan." className="max-w-48">
                    <Input name="score" type="number" min={0} max={10} inputMode="numeric" defaultValue={note?.score ?? ''} />
                  </Labelled>
                </SaveForm>
              </div>
            </Section>
          ) : null}

          {readsNotes && earlier.length ? (
            <Section title="Earlier visits">
              <ul className="divide-y">
                {earlier.map((one) => {
                  const past = notes.get(one.id)
                  return (
                    <li key={one.id} className="px-4 py-3.5 text-sm leading-6 sm:px-5">
                      <p className="font-semibold">{shortDay(one.starts_at!)}{past?.score != null ? `, pain ${past.score} of 10` : ''}</p>
                      <p className="break-words whitespace-pre-line text-muted-foreground">{past?.note || 'No notes were written.'}</p>
                    </li>
                  )
                })}
              </ul>
            </Section>
          ) : null}
        </div>

        <div className="space-y-6">
          {visit.status === 'done' ? (
            <Section title="What comes next">
              <div className="space-y-4 p-4 text-sm leading-6 sm:p-5">
                <p>{following ? <>The next visit is <Link href={`/dashboard/visits/${following.id}`} className="font-semibold underline">{when(following.starts_at!)}</Link>.</> : `${patient.name.split(' ')[0]} has nothing booked.`}</p>
                {following || !arranges.length ? null : (
                  <div className="flex flex-wrap gap-2">
                    {readsNotes ? <Link href={`/dashboard/patients/${patient.id}/plan`} className={buttonVariants({ className: 'h-10 px-4' })}>Make a treatment plan</Link> : null}
                    <Link href={`/dashboard/patients/${patient.id}#book`} className={buttonVariants({ variant: 'outline', className: 'h-10 px-4' })}>Book one visit</Link>
                  </div>
                )}
              </div>
            </Section>
          ) : null}
          {visit.place === 'home' ? (
            <Section title="Where">
              <p className="px-4 py-4 text-sm leading-6 break-words whitespace-pre-line sm:px-5">
                {patient.address ?? 'No address yet. Add it to the patient’s record.'}
                {patient.area ? `\n${patient.area}` : ''}
                {patient.home_notes ? `\n${patient.home_notes}` : ''}
              </p>
              {visit.status === 'done' ? <p className="border-t px-4 py-3 text-sm text-muted-foreground sm:px-5">{visit.code_matched ? 'The patient’s code matched.' : 'Started without the patient’s code.'}</p> : null}
            </Section>
          ) : null}

          {visit.fee > 0 && visit.status !== 'cancelled' ? (
            <Section title={`Fee ${rupees(visit.fee)}`}>
              <div className="p-4 sm:p-5">
                {visit.paid_at ? (
                  <div className="space-y-3">
                    <p className="text-sm">Paid on {shortDay(visit.paid_at)}{visit.paid_by ? ` by ${PAID[visit.paid_by]}` : ''}.</p>
                    {visit.receipt ? <CopyLink path={`/visits/${patient.link}/receipt/${id}`} phone={patient.phone} message={`Hello ${patient.name.split(' ')[0]}, here is your receipt from ${practice.name}:`} /> : null}
                    <SaveForm action={setPaid.bind(null, id)} submit="Mark as not paid" variant="outline" />
                  </div>
                ) : (
                  <SaveForm action={setPaid.bind(null, id)} submit="Mark as paid">
                    <Labelled label="How they paid">
                      <select name="by" defaultValue="upi"><option value="upi">UPI</option><option value="cash">Cash</option><option value="card">Card</option><option value="other">Another way</option></select>
                    </Labelled>
                  </SaveForm>
                )}
              </div>
            </Section>
          ) : null}

          {canArrange ? (
            <Section title={visit.starts_at ? 'Change the time' : 'Choose a time'}>
              <div className="space-y-5 p-4 sm:p-5">
                <SaveForm action={moveVisit.bind(null, id)} submit={visit.starts_at ? 'Move' : 'Book this time'}>
                  <div className="grid grid-cols-2 gap-3">
                    <Labelled label="Day"><Input name="day" type="date" min={today()} defaultValue={day && day >= today() ? day : ''} required /></Labelled>
                    <Labelled label="Time"><Input name="time" type="time" step={300} defaultValue={visit.starts_at ? fromMinutes(minuteOf(visit.starts_at)) : ''} required /></Labelled>
                  </div>
                </SaveForm>
                {visit.status === 'booked' ? <SaveForm action={cancelVisit.bind(null, id, true)} submit="I can’t make it" variant="outline" confirm="The time is freed, and the patient chooses a new one on their page. Nothing is charged. Tell them on WhatsApp, because no message is sent." /> : null}
                {visit.status !== 'missed' ? <SaveForm action={cancelVisit.bind(null, id, false)} submit="Cancel the visit" variant="outline" confirm={`The visit is dropped and not charged.${plan ? ` The plan then has ${count(1, 'visit')} fewer.` : ''}`} /> : null}
              </div>
            </Section>
          ) : null}
        </div>
      </div>
    </div>
  )
}

const minuteOf = (value: string) => {
  const [hour = 0, minute = 0] = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' }).format(new Date(value)).split(':').map(Number)
  return hour * 60 + minute
}
