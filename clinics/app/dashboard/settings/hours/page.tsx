import Link from 'next/link'

import { RemoveButton } from '@/components/remove-button'
import { buttonVariants } from '@/components/ui/button'
import { Choice, Labelled, Section } from '@/components/ui/fields'
import { Input } from '@/components/ui/input'
import { SaveForm } from '@/components/ui/save-form'
import { rows, session } from '@/lib/session'
import { minuteClock, noon, shortDay, today, WEEKDAYS } from '@/lib/time'
import type { Hours } from '@/lib/types'

import { addHours, addTimeOff, removeHours, removeTimeOff } from '../actions'

export default async function HoursPage({ searchParams }: { searchParams: Promise<{ who?: string }> }) {
  const { who } = await searchParams
  const { backend, arranges, mine, me } = await session()
  const person = arranges.find((one) => one.id === who) ?? arranges.find((one) => one.id === mine?.id) ?? arranges[0]
  if (!person) return <p className="text-sm text-muted-foreground">Nobody here takes bookings yet.</p>

  const [hoursResult, offResult] = await Promise.all([
    backend.from('hours').select('*').eq('professional_id', person.id).order('weekday').order('starts'),
    backend.from('time_off').select('*').eq('professional_id', person.id).gte('last_day', today()).order('first_day'),
  ])
  const hours = rows<Hours>(hoursResult)
  const off = rows<{ id: string; first_day: string; last_day: string }>(offResult)
  const mayChange = me.role !== 'reception'

  return (
    <div className="space-y-6">
      {arranges.length > 1 ? (
        <div className="flex flex-wrap gap-2">
          {arranges.map((one) => <Link key={one.id} href={`/dashboard/settings/hours?who=${one.id}`} aria-current={one.id === person.id ? 'true' : undefined} className={buttonVariants({ variant: one.id === person.id ? 'secondary' : 'outline', size: 'lg' })}>{one.name}</Link>)}
        </div>
      ) : null}
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Section title="Working hours" about="Patients can only choose times inside these.">
          <ul className="divide-y">
            {WEEKDAYS.map((name, i) => {
              const list = hours.filter((one) => one.weekday === i + 1)
              return (
                <li key={name} className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-start gap-3 px-4 py-2.5 sm:px-5">
                  <span className="pt-1.5 text-sm font-semibold">{name}</span>
                  {list.length ? (
                    <ul>
                      {list.map((one) => (
                        <li key={one.id} className="flex min-h-9 items-center justify-between gap-2 text-sm">
                          <span>{minuteClock(one.starts)} to {minuteClock(one.ends)} <span className="text-muted-foreground">{one.place === 'home' ? 'home' : 'clinic'}</span></span>
                          {mayChange ? <RemoveButton action={removeHours.bind(null, one.id)} label={`Remove ${name} ${minuteClock(one.starts)}`} /> : null}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <span className="pt-1.5 text-sm text-muted-foreground">Closed</span>
                  )}
                </li>
              )
            })}
          </ul>
        </Section>
        <div className="space-y-6">
          {mayChange ? (
            <Section title="Add hours">
              <div className="p-4 sm:p-5">
                <SaveForm action={addHours.bind(null, person.id)} submit="Add hours">
                  <fieldset>
                    <legend className="mb-1.5 text-sm font-semibold">Days</legend>
                    <div className="grid grid-cols-7 gap-1.5">
                      {WEEKDAYS.map((name, i) => (
                        <label key={name} className="relative grid h-11 cursor-pointer place-items-center rounded-lg border bg-card text-sm font-semibold hover:border-brand-gold has-checked:border-brand-navy has-checked:bg-brand-navy has-checked:text-white has-focus-visible:ring-2 has-focus-visible:ring-ring">
                          <input type="checkbox" name="weekday" value={i + 1} aria-label={name} defaultChecked={i < 5} className="sr-only" />{name.slice(0, 2)}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <div className="grid grid-cols-2 gap-2">
                    <Choice name="place" value="clinic" defaultChecked>At the clinic</Choice>
                    <Choice name="place" value="home">Home visits</Choice>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <Labelled label="From"><Input name="starts" type="time" step={900} required defaultValue="09:00" /></Labelled>
                    <Labelled label="Until"><Input name="ends" type="time" step={900} required defaultValue="13:00" /></Labelled>
                  </div>
                </SaveForm>
              </div>
            </Section>
          ) : null}
          <Section title="Days off">
            {off.length ? (
              <ul className="divide-y border-b">
                {off.map((one) => {
                  const text = one.first_day === one.last_day ? shortDay(noon(one.first_day)) : `${shortDay(noon(one.first_day))} to ${shortDay(noon(one.last_day))}`
                  return <li key={one.id} className="flex items-center justify-between gap-2 px-4 py-1.5 text-sm sm:px-5">{text}<RemoveButton action={removeTimeOff.bind(null, one.id)} label={`Remove ${text}`} /></li>
                })}
              </ul>
            ) : null}
            <div className="p-4 sm:p-5">
              <SaveForm action={addTimeOff.bind(null, person.id)} submit="Add days off" variant="outline">
                <div className="grid grid-cols-2 gap-3">
                  <Labelled label="First day"><Input name="first_day" type="date" min={today()} required /></Labelled>
                  <Labelled label="Last day"><Input name="last_day" type="date" min={today()} /></Labelled>
                </div>
              </SaveForm>
            </div>
          </Section>
        </div>
      </div>
    </div>
  )
}
