'use client'

import { useEffect, useRef, useState, useTransition } from 'react'

import { previewPlan, sendPlan, type PlanInput, type PlannedVisit } from '@/app/dashboard/actions'
import { Button } from '@/components/ui/button'
import { Choice, Labelled, Section } from '@/components/ui/fields'
import { Input } from '@/components/ui/input'
import { fromMinutes, minuteClock, toMinutes, WEEKDAYS, when } from '@/lib/time'
import { count, PLACE, rupees, type Hours, type Place, type Plan, type Service } from '@/lib/types'
import { cn } from '@/lib/utils'

type Props = {
  patient: { id: string; name: string; hasAddress: boolean }
  professionals: { id: string; name: string }[]
  self: string | null
  services: Service[]
  hours: Hours[]
  /** A plan the patient has not accepted, which this one replaces */
  earlier: Plan | null
  tomorrow: string
  lateHours: number
}

const feeOf = (service: Service, place: Place) => (place === 'clinic' ? service.clinic_fee : service.home_fee)

export function PlanBuilder({ patient, professionals, self, services, hours, earlier, tomorrow, lateHours }: Props) {
  const first = services[0]
  const [plan, setPlan] = useState<PlanInput>(() => {
    const professional = earlier?.professional_id ?? self ?? professionals[0]!.id
    const place: Place = earlier?.place ?? (first && first.clinic_fee === null ? 'home' : 'clinic')
    const open = hours.find((one) => one.professional_id === professional && one.place === place)
    return {
      patient: patient.id, professional, place,
      title: earlier?.title ?? '', goal: earlier?.goal ?? '',
      minutes: earlier?.minutes ?? first?.minutes ?? 45, fee: earlier?.fee ?? (first ? feeOf(first, place) : null) ?? 0,
      visits: earlier?.visits ?? 8, weekdays: earlier?.weekdays ?? [open?.weekday ?? 1], every: earlier?.every_weeks ?? 1,
      starts: earlier?.starts ?? open?.starts ?? 600, first: earlier && earlier.first_day > tomorrow ? earlier.first_day : tomorrow, pay: earlier?.pay ?? 'each',
    }
  })
  const [times, setTimes] = useState<PlannedVisit[] | null>(null)
  const [message, setMessage] = useState('')
  const [pending, start] = useTransition()
  const set = (change: Partial<PlanInput>) => setPlan((now) => ({ ...now, ...change }))

  const ready = plan.weekdays.length > 0 && plan.visits >= 1 && plan.visits <= 60 && plan.minutes >= 10 && plan.minutes <= 240 && plan.every >= 1 && plan.every <= 12 && Number.isFinite(plan.starts) && plan.first.length === 10 && plan.first >= tomorrow
  const key = JSON.stringify([plan.professional, plan.place, plan.minutes, plan.weekdays, plan.every, plan.starts, plan.first, plan.visits])
  const latest = useRef('')
  useEffect(() => {
    latest.current = key
    if (!ready) return
    // Waits until the typing stops, and drops an answer that comes too late
    const timer = setTimeout(async () => {
      try {
        const answer = await previewPlan(plan)
        if (latest.current === key) setTimes(answer)
      } catch {
        if (latest.current === key) setTimes(null)
      }
    }, 350)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready])

  const taken = times?.filter((one) => !one.is_free).length ?? 0
  const submit = (agreed: boolean) => {
    if (!plan.title.trim()) return setMessage('Give the plan a name the patient understands.')
    if (!ready) return setMessage('Check the days, times and number of visits.')
    start(async () => {
      const result = await sendPlan(plan, agreed, earlier?.id ?? null).catch(() => null)
      // A saved plan leads to the patient's page, and then there is no result to show
      if (result && !result.ok) setMessage(result.message)
    })
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <div className="space-y-6">
        <Section title="The treatment">
          <div className="space-y-5 p-4 sm:p-5">
            <Labelled label="Name of the plan"><Input value={plan.title} maxLength={120} placeholder="Knee rehabilitation" onChange={(event) => set({ title: event.target.value })} /></Labelled>
            <Labelled label="Goal (optional)" hint="In words the patient would use. Don’t promise a result."><textarea rows={2} maxLength={600} value={plan.goal} onChange={(event) => set({ goal: event.target.value })} /></Labelled>
            {professionals.length > 1 ? (
              <Labelled label="With"><select value={plan.professional} onChange={(event) => set({ professional: event.target.value })}>{professionals.map((one) => <option key={one.id} value={one.id}>{one.name}</option>)}</select></Labelled>
            ) : null}
            <fieldset>
              <legend className="mb-1.5 text-sm font-semibold">Where</legend>
              <div className="grid grid-cols-2 gap-2">
                {(['clinic', 'home'] as const).map((place) => <Choice key={place} name="place" value={place} checked={plan.place === place} onChange={() => set({ place })}>{PLACE[place]}</Choice>)}
              </div>
              {plan.place === 'home' && !patient.hasAddress ? <p className="mt-2 text-sm text-destructive">This patient has no address yet. Add it to their record.</p> : null}
            </fieldset>
            {services.length ? (
              <Labelled label="Take length and fee from a service">
                <select defaultValue="" onChange={(event) => {
                  const service = services.find((one) => one.id === event.target.value)
                  if (!service) return
                  const place = feeOf(service, plan.place as Place) === null ? (plan.place === 'home' ? 'clinic' : 'home') : (plan.place as Place)
                  set({ place, minutes: service.minutes, fee: feeOf(service, place) ?? 0 })
                }}>
                  <option value="">Keep what is below</option>
                  {services.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}
                </select>
              </Labelled>
            ) : null}
            <div className="grid grid-cols-2 gap-3">
              <Labelled label="Minutes each"><Input type="number" min={10} max={240} step={5} value={plan.minutes || ''} onChange={(event) => set({ minutes: Math.round(Number(event.target.value)) })} /></Labelled>
              <Labelled label="Fee each, ₹"><Input type="number" min={0} step={50} value={plan.fee || ''} onChange={(event) => set({ fee: Math.max(0, Math.round(Number(event.target.value))) })} /></Labelled>
            </div>
          </div>
        </Section>

        <Section title="When">
          <div className="space-y-5 p-4 sm:p-5">
            <fieldset>
              <legend className="mb-1.5 text-sm font-semibold">Days</legend>
              <div className="grid grid-cols-7 gap-1.5">
                {WEEKDAYS.map((name, i) => {
                  const on = plan.weekdays.includes(i + 1)
                  return (
                    <button key={name} type="button" aria-pressed={on} aria-label={name} onClick={() => set({ weekdays: on ? plan.weekdays.filter((one) => one !== i + 1) : [...plan.weekdays, i + 1].sort() })}
                      className={cn('h-11 rounded-lg border text-sm font-semibold transition-colors', on ? 'border-brand-navy bg-brand-navy text-white' : 'bg-card hover:border-brand-gold')}>
                      {name.slice(0, 2)}
                    </button>
                  )
                })}
              </div>
            </fieldset>
            <div className="grid grid-cols-2 gap-3">
              <Labelled label="Time"><Input type="time" step={300} value={Number.isFinite(plan.starts) ? fromMinutes(plan.starts) : ''} onChange={(event) => set({ starts: toMinutes(event.target.value) })} /></Labelled>
              <Labelled label="Repeat"><select value={plan.every} onChange={(event) => set({ every: Number(event.target.value) })}><option value={1}>Every week</option>{[2, 3, 4, 6, 8].map((n) => <option key={n} value={n}>Every {n} weeks</option>)}</select></Labelled>
              <Labelled label="Starting from"><Input type="date" min={tomorrow} value={plan.first} onChange={(event) => set({ first: event.target.value })} /></Labelled>
              <Labelled label="Number of visits"><Input type="number" min={1} max={60} value={plan.visits || ''} onChange={(event) => set({ visits: Math.round(Number(event.target.value)) })} /></Labelled>
            </div>
          </div>
        </Section>

        <Section title="Payment">
          <fieldset className="grid grid-cols-2 gap-2 p-4 sm:p-5">
            <legend className="sr-only">Payment</legend>
            <Choice name="pay" value="each" checked={plan.pay === 'each'} onChange={() => set({ pay: 'each' })}>After each visit</Choice>
            <Choice name="pay" value="advance" checked={plan.pay === 'advance'} onChange={() => set({ pay: 'advance' })}>All in advance</Choice>
          </fieldset>
        </Section>
      </div>

      <div className="lg:sticky lg:top-8">
        <Section title={ready ? `${count(plan.visits, 'visit')}, ${rupees(plan.fee * plan.visits)} in all` : 'The visits'} about={ready ? `${PLACE[plan.place as Place]}, ${minuteClock(plan.starts)}` : undefined}>
          {ready && times ? (
            <ol className="max-h-80 divide-y overflow-y-auto">
              {times.map((one) => (
                <li key={one.number} className="flex justify-between gap-3 px-4 py-2.5 text-sm sm:px-5">
                  <span><span className="mr-2 inline-block w-5 text-right text-muted-foreground tabular-nums">{one.number}</span>{when(one.starts_at)}</span>
                  {one.is_free ? null : <span className="font-semibold text-destructive">Taken</span>}
                </li>
              ))}
            </ol>
          ) : (
            <p className="px-4 py-6 text-sm text-muted-foreground sm:px-5">{ready ? 'Looking at your diary…' : 'Choose the days, time and number of visits.'}</p>
          )}
          <div className="space-y-3 border-t p-4 sm:p-5">
            {taken ? <p className="text-sm leading-6">{taken === 1 ? 'One time is' : `${taken} times are`} taken or on a day off. The patient chooses another time for {taken === 1 ? 'it' : 'those'}, or change the plan now.</p> : null}
            <p className="text-sm leading-6 text-muted-foreground">Cancelled less than {count(lateHours, 'hour')} before, a visit counts as used. The patient sees this before accepting.</p>
            <div className="flex flex-wrap gap-2">
              <Button className="h-10 px-4" disabled={pending} onClick={() => submit(false)}>{pending ? 'One moment…' : earlier ? 'Save the new plan' : 'Save for the patient to accept'}</Button>
              <Button variant="outline" className="h-10 px-4" disabled={pending} onClick={() => submit(true)}>They agreed already: book it</Button>
            </div>
            {message ? <p role="alert" className="text-sm text-destructive">{message}</p> : null}
          </div>
        </Section>
      </div>
    </div>
  )
}
