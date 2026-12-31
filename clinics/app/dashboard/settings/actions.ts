'use server'

import { revalidatePath } from 'next/cache'

import { createClient } from '@/lib/backend/server'
import { explain, type Result } from '@/lib/result'
import { isDay, toMinutes } from '@/lib/time'

const text = (form: FormData, name: string) => String(form.get(name) ?? '').trim()
const lines = (form: FormData, name: string) => [...new Set(text(form, name).split(/[\n,]/).map((one) => one.trim()).filter(Boolean))]
// In a text[] column, as Postgres writes it
const list = (values: string[]) => values.map((one) => one.slice(0, 80))
const amount = (form: FormData, name: string) => (text(form, name) === '' ? null : Math.round(Number(text(form, name))))
const no = (message: string): Result => ({ ok: false, message })

type Answer = { data: unknown[] | null; error: { code?: string; message: string } | null }
function finish({ data, error }: Answer, message = 'Saved.'): Result {
  if (error) return no(explain(error))
  if (!data?.length) return no('Nothing was changed. You may not have permission to do this.')
  revalidatePath('/', 'layout')
  return { ok: true, message }
}
const practiceId = async (backend: Awaited<ReturnType<typeof createClient>>) => (await backend.rpc('my_practice')).data as string

export async function savePractice(id: string, _: Result, form: FormData): Promise<Result> {
  const slug = text(form, 'slug').toLowerCase()
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length < 3) return no('Use at least 3 small letters or numbers in the address, with dashes between words.')
  const phone = text(form, 'phone')
  if (phone && !/^\+?\d{10,15}$/.test(phone.replace(/[\s-]/g, ''))) return no('Enter a phone number with at least 10 digits.')
  const upi = text(form, 'upi_id')
  if (upi && !/^[\w.-]{2,64}@[A-Za-z0-9.-]{2,64}$/.test(upi)) return no('That does not look like a UPI ID, such as name@bank.')
  const backend = await createClient()
  const result = await backend.from('practices').update({
    slug, name: text(form, 'name'), tagline: text(form, 'tagline') || null, about: text(form, 'about') || null, arrival: text(form, 'arrival') || null, phone: phone.replace(/[\s-]/g, '') || null, clinic_address: text(form, 'clinic_address') || null, area: text(form, 'area') || null, city: text(form, 'city') || null,
    home_areas: list(lines(form, 'home_areas')), upi_id: upi || null,
    travel_minutes: Number(text(form, 'travel_minutes')), notice_hours: Number(text(form, 'notice_hours')), late_hours: Number(text(form, 'late_hours')),
  }).eq('id', id).select('id')
  return result.error?.code === '23505' || result.error?.message.includes('slug') ? no('That address is already used. Choose another one.') : finish(result)
}

export async function publish(on: boolean, _: Result, __: FormData): Promise<Result> {
  const { error } = await (await createClient()).rpc('publish_practice', { p_on: on })
  if (error) return no(explain(error))
  revalidatePath('/', 'layout')
  return { ok: true, message: on ? 'Your page is online.' : 'Your page is offline.' }
}

export async function saveProfessional(id: string | null, _: Result, form: FormData): Promise<Result> {
  const since = text(form, 'practising_since')
  const fields = {
    name: text(form, 'name'), title: text(form, 'title'), qualifications: text(form, 'qualifications'), registration: text(form, 'registration'),
    practising_since: since ? Number(since) : null, languages: text(form, 'languages'), treats: list(lines(form, 'treats')),
    story: text(form, 'story'), experience: text(form, 'experience').split('\n').map((one) => one.trim().slice(0, 160)).filter(Boolean).slice(0, 12),
  }
  if (!fields.name) return no('Enter a name.')
  const backend = await createClient()
  return finish(
    id ? await backend.from('professionals').update(fields).eq('id', id).select('id') : await backend.from('professionals').insert({ ...fields, practice_id: await practiceId(backend) }).select('id'),
  )
}
export async function setProfessionalActive(id: string, on: boolean, _: Result, __: FormData): Promise<Result> {
  return finish(await (await createClient()).from('professionals').update({ is_active: on }).eq('id', id).select('id'))
}

export async function saveService(id: string | null, _: Result, form: FormData): Promise<Result> {
  const fields = { name: text(form, 'name'), about: text(form, 'about'), minutes: Number(text(form, 'minutes')), clinic_fee: amount(form, 'clinic_fee'), home_fee: amount(form, 'home_fee'), is_first_visit: form.get('is_first_visit') === 'on' }
  if (!fields.name) return no('Give the service a name.')
  if (fields.clinic_fee === null && fields.home_fee === null) return no('Enter a fee for the clinic, for home, or both.')
  const backend = await createClient()
  return finish(id ? await backend.from('services').update(fields).eq('id', id).select('id') : await backend.from('services').insert({ ...fields, practice_id: await practiceId(backend) }).select('id'))
}
export async function setServiceActive(id: string, on: boolean, _: Result, __: FormData): Promise<Result> {
  return finish(await (await createClient()).from('services').update({ is_active: on }).eq('id', id).select('id'))
}

export async function addHours(professional: string, _: Result, form: FormData): Promise<Result> {
  const starts = toMinutes(text(form, 'starts'))
  const ends = toMinutes(text(form, 'ends')) || 1440
  const place = text(form, 'place')
  const days = form.getAll('weekday').map(Number).filter((day) => day >= 1 && day <= 7)
  if (!days.length) return no('Choose at least one day.')
  if (!(ends > starts)) return no('The end has to be later than the start.')
  const backend = await createClient()
  const existing = await backend.from('hours').select('weekday, starts, ends').eq('professional_id', professional)
  if (existing.error) return no(explain(existing.error))
  if ((existing.data as { weekday: number; starts: number; ends: number }[]).some((one) => days.includes(one.weekday) && one.starts < ends && one.ends > starts)) {
    return no('These hours overlap with hours that are already there. Remove those first.')
  }
  const practice = await practiceId(backend)
  return finish(await backend.from('hours').insert(days.map((weekday) => ({ practice_id: practice, professional_id: professional, weekday, place, starts, ends }))).select('id'), 'Added.')
}
export async function removeHours(id: string) {
  const { error } = await (await createClient()).from('hours').delete().eq('id', id).select('id')
  if (error) throw new Error(error.message)
  revalidatePath('/', 'layout')
}
export async function addTimeOff(professional: string, _: Result, form: FormData): Promise<Result> {
  const first = text(form, 'first_day')
  const last = text(form, 'last_day') || first
  if (!isDay(first) || !isDay(last) || last < first) return no('Choose the first and the last day off.')
  const backend = await createClient()
  return finish(await backend.from('time_off').insert({ practice_id: await practiceId(backend), professional_id: professional, first_day: first, last_day: last }).select('id'), 'Added. Visits already booked on these days stay, so move them yourself.')
}
export async function removeTimeOff(id: string) {
  const { error } = await (await createClient()).from('time_off').delete().eq('id', id).select('id')
  if (error) throw new Error(error.message)
  revalidatePath('/', 'layout')
}

export type InviteResult = Result & { path?: string }
export async function inviteMember(_: InviteResult, form: FormData): Promise<InviteResult> {
  const name = text(form, 'full_name')
  if (!name) return no('Enter their name.')
  const backend = await createClient()
  const { data, error } = await backend.from('team_invites').insert({ practice_id: await practiceId(backend), full_name: name, role: text(form, 'role') }).select('code').single()
  if (error) return no(explain(error))
  revalidatePath('/dashboard/settings/team')
  return { ok: true, message: `Send this link to ${name}. It works once, for 7 days.`, path: `/join/${data.code}` }
}
export async function cancelTeamInvite(id: string, _: Result, __: FormData): Promise<Result> {
  return finish(await (await createClient()).from('team_invites').delete().eq('id', id).select('id'), '')
}
export async function saveMember(id: string, _: Result, form: FormData): Promise<Result> {
  return finish(await (await createClient()).from('members').update({ role: text(form, 'role'), is_active: form.get('is_active') === 'on' }).eq('id', id).select('id'))
}
