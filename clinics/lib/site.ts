import 'server-only'

import { notFound, permanentRedirect } from 'next/navigation'
import { cache } from 'react'

import { createPublicClient } from '@/lib/backend/public'
import { pageOf } from '@/lib/links'
import type { PracticePage } from '@/lib/public'
import { minuteClock, weekdayName } from '@/lib/time'
import { count, type Place } from '@/lib/types'

/** Everything a visitor may see of a practice, once per request */
export const readPractice = cache(async (slug: string) => {
  if (!/^[a-z0-9-]{3,60}$/i.test(slug)) return null
  const { data, error } = await createPublicClient().rpc('practice_page', { p_slug: slug })
  if (error) throw new Error(error.message)
  return data as PracticePage | null
})

/** For a page that isn't there: an address the clinic used before leads to the same page at the new one. */
export async function leavePractice(slug: string, inside = ''): Promise<never> {
  if (/^[a-z0-9-]{3,60}$/i.test(slug)) {
    const { data, error } = await createPublicClient().rpc('practice_moved', { p_slug: slug })
    if (error) throw new Error(error.message)
    if (data) permanentRedirect(pageOf(data as string, inside))
  }
  notFound()
}

type Person = PracticePage['professionals'][number]

/** Mon to Fri, 9:00 am to 1:00 pm: days with the same hours on one line */
export function hoursOf(hours: Person['hours'], place: Place) {
  const lines: { from: number; to: number; text: string }[] = []
  for (let day = 1; day <= 7; day += 1) {
    const text = hours.filter((one) => one.weekday === day && one.place === place).map((one) => `${minuteClock(one.starts)} to ${minuteClock(one.ends)}`).join(', ')
    if (!text) continue
    const last = lines.at(-1)
    if (last && last.text === text && last.to === day - 1) last.to = day
    else lines.push({ from: day, to: day, text })
  }
  return lines.map((one) => ({ days: one.from === one.to ? weekdayName(one.from) : `${weekdayName(one.from).slice(0, 3)} to ${weekdayName(one.to).slice(0, 3)}`, text: one.text }))
}

export const yearsOf = (person: Person) => (person.practising_since ? new Date().getFullYear() - person.practising_since : 0)

/** The first free times a new patient can take, with whom and where */
export async function nextTimes(practice: PracticePage, today: string) {
  for (const person of practice.professionals) {
    for (const service of practice.services.filter((one) => one.is_first_visit)) {
      for (const place of ['clinic', 'home'] as const) {
        const fee = place === 'clinic' ? service.clinic_fee : service.home_fee
        if (fee === null || !person.hours.some((one) => one.place === place)) continue
        const { data, error } = await createPublicClient().rpc('first_visit_times', { p_slug: practice.slug, p_professional: person.id, p_service: service.id, p_place: place, p_from: today, p_days: 14 })
        // The page is still useful without them
        if (error) { console.error(error); return null }
        const all = (data as { starts_at: string }[]).map((one) => one.starts_at)
        // One a day tells more than three in the same morning
        const days = [...new Map(all.toReversed().map((time) => [new Date(new Date(time).getTime() + 19_800_000).toISOString().slice(0, 10), time])).values()].sort().slice(0, 3)
        if (days.length) return { person, service, place, fee, times: days }
      }
    }
  }
  return null
}

/** The clinic's own questions, then what its settings already answer */
export function questionsOf(practice: PracticePage) {
  const late = practice.late_hours
  return [
    ...practice.questions,
    { question: 'How do I pay?', answer: `You pay ${practice.name} directly, by UPI or in person. The fee is shown before you book, and you don’t pay anything on this website.` },
    { question: 'Can I move or cancel a visit?', answer: late ? `Yes, on your own page, up to ${count(late, 'hour')} before it starts. After that, the visit counts as used.` : 'Yes, on your own page, until it starts.' },
    ...(practice.home_areas.length ? [{ question: 'Do you visit at home?', answer: `Yes, in ${practice.home_areas.join(', ')}. Choose “At home” when you book. You get a code to say at the door, so you know the right person has come.` }] : []),
    { question: 'Will I need more than one visit?', answer: 'You find that out at the first one. If you do, you get a plan with every date and the full cost. Nothing is booked until you accept it.' },
    { question: 'Who can see my details?', answer: `Only the team at ${practice.name}. Notes about your treatment are read only by the people who treat you.` },
  ]
}
