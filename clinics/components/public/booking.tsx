'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { TimePicker } from '@/components/public/time-picker'
import { Choice, Labelled } from '@/components/ui/fields'
import { Input } from '@/components/ui/input'
import { SaveForm } from '@/components/ui/save-form'
import { bookFirstVisit, firstVisitTimes } from '@/lib/public-actions'
import type { PracticePage } from '@/lib/public'
import { when } from '@/lib/time'
import { count, PLACE, rupees, type Place } from '@/lib/types'

/** first: a professional, place or time chosen on another page */
export function Booking({ practice, today, first = {} }: { practice: PracticePage; today: string; first?: { professional?: string; place?: string; time?: string } }) {
  const options = practice.services.filter((one) => one.is_first_visit).flatMap((service) =>
    (['clinic', 'home'] as const).flatMap((place) => {
      const fee = place === 'clinic' ? service.clinic_fee : service.home_fee
      return fee === null ? [] : [{ key: `${service.id} ${place}`, service, place: place as Place, fee }]
    }),
  )
  const offers = (professional: string, place: Place) => practice.professionals.find((one) => one.id === professional)?.hours.some((one) => one.place === place)
  const [professional, setProfessional] = useState((practice.professionals.find((one) => one.id === first.professional) ?? practice.professionals[0])?.id ?? '')
  const possible = options.filter((one) => offers(professional, one.place))
  const [key, setKey] = useState(options.find((one) => one.place === first.place && offers(professional, one.place))?.key ?? '')
  const option = possible.find((one) => one.key === key) ?? possible[0]
  const [time, setTime] = useState<string | null>(first.time ?? null)
  const details = useRef<HTMLDivElement>(null)

  const service = option?.service.id
  const place = option?.place
  const load = useCallback((from: string) => (service && place ? firstVisitTimes(practice.slug, professional, service, place, from) : Promise.resolve([])), [practice.slug, professional, service, place])

  useEffect(() => {
    if (time) details.current?.scrollIntoView({ block: 'nearest' })
  }, [time])

  if (!option) return <p className="text-sm leading-6">Online booking is closed just now.{practice.phone ? <> Please call <a className="font-semibold underline" href={`tel:${practice.phone}`}>{practice.phone}</a>.</> : null}</p>

  return (
    <div className="space-y-6">
      {practice.professionals.length > 1 ? (
        <Labelled label="With">
          <select value={professional} onChange={(event) => { setProfessional(event.target.value); setTime(null) }}>
            {practice.professionals.map((one) => <option key={one.id} value={one.id}>{one.name}, {one.title}</option>)}
          </select>
        </Labelled>
      ) : null}

      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold">First visit</legend>
        <div className={possible.length > 1 ? 'grid gap-2 sm:grid-cols-2' : ''}>
          {possible.map((one) => (
            <Choice key={one.key} name="visit" value={one.key} checked={one.key === option.key} onChange={() => { setKey(one.key); setTime(null) }}>
              <span>
                {possible.some((other) => other.service.id !== one.service.id) ? <span className="block">{one.service.name}</span> : null}
                {PLACE[one.place]}, {rupees(one.fee)}
              </span>
            </Choice>
          ))}
        </div>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{option.service.name}, {option.service.minutes} minutes.{option.service.about ? ` ${option.service.about}` : ''}</p>
      </fieldset>

      <TimePicker key={`${professional} ${option.key}`} load={load} from={today} chosen={time} onChoose={setTime} phone={practice.phone} />

      {time ? (
        <div ref={details} className="scroll-mt-4 border-t pt-6">
          <p className="mb-4 text-lg font-semibold">{when(time)}</p>
          <SaveForm action={bookFirstVisit.bind(null, practice.slug, { professional, service: option.service.id, place: option.place, starts: time })} submit="Book this visit">
            <div className="grid gap-4 sm:grid-cols-2">
              <Labelled label="Patient’s name"><Input name="name" required minLength={2} maxLength={80} autoComplete="name" /></Labelled>
              <Labelled label="Phone"><Input name="phone" type="tel" required autoComplete="tel" /></Labelled>
            </div>
            {option.place === 'home' ? (
              <>
                <Labelled label="Area"><select name="area" required defaultValue=""><option value="" disabled>Choose your area</option>{practice.home_areas.map((area) => <option key={area}>{area}</option>)}</select></Labelled>
                <Labelled label="Full address"><textarea name="address" rows={2} required minLength={8} maxLength={400} autoComplete="street-address" /></Labelled>
                <Labelled label="At the door (optional)" hint="Floor, lift, and who will be home."><Input name="home_notes" maxLength={300} /></Labelled>
              </>
            ) : null}
            <Labelled label="What do you need help with? (optional)"><textarea name="reason" rows={3} maxLength={600} /></Labelled>
            <div className="absolute -left-[9999px]" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
            <label className="flex items-start gap-3 text-sm leading-6">
              <input type="checkbox" name="consent" required className="mt-1" />
              {practice.name} may keep these details and my treatment records, so that they can treat me.
            </label>
            <p className="text-sm leading-6 text-muted-foreground">
              You pay {practice.name} directly.{practice.late_hours ? ` You can move or cancel up to ${count(practice.late_hours, 'hour')} before. After that, the visit counts as used.` : ''} In an emergency, don’t book here: call 112.
            </p>
          </SaveForm>
        </div>
      ) : null}
    </div>
  )
}
