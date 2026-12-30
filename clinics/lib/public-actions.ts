'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

import { sendAlerts } from '@/lib/alerts/send'
import { createPublicClient } from '@/lib/backend/public'
import { explain, type Result } from '@/lib/result'
import { isDay } from '@/lib/time'

// For people who never sign in. The database checks every value again.
const text = (form: FormData, name: string) => String(form.get(name) ?? '').trim()
type Times = { starts_at: string }[]

export async function firstVisitTimes(slug: string, professional: string, service: string, place: string, from: string): Promise<string[] | null> {
  if (!isDay(from)) return []
  const { data, error } = await createPublicClient().rpc('first_visit_times', { p_slug: slug, p_professional: professional, p_service: service, p_place: place, p_from: from, p_days: 14 })
  if (error) { console.error(error); return null }
  return (data as Times).map((one) => one.starts_at)
}

export async function patientTimes(link: string, visit: string, from: string): Promise<string[] | null> {
  if (!isDay(from)) return []
  const { data, error } = await createPublicClient().rpc('patient_times', { p_link: link, p_visit: visit, p_from: from, p_days: 14 })
  if (error) { console.error(error); return null }
  return (data as Times).map((one) => one.starts_at)
}

export async function bookFirstVisit(slug: string, chosen: { professional: string; service: string; place: string; starts: string }, _: Result, form: FormData): Promise<Result> {
  // People can't see this field; only form-filling programs complete it.
  if (text(form, 'website')) return { ok: true, message: 'Thank you.' }
  const { data, error } = await createPublicClient().rpc('book_first_visit', {
    p_slug: slug, p_professional: chosen.professional, p_service: chosen.service, p_place: chosen.place, p_starts_at: chosen.starts,
    p_name: text(form, 'name'), p_phone: text(form, 'phone'), p_reason: text(form, 'reason') || null, p_area: text(form, 'area') || null,
    p_address: text(form, 'address') || null, p_home_notes: text(form, 'home_notes') || null, p_consent: form.get('consent') === 'on',
  })
  if (error) return { ok: false, message: explain(error) }
  await sendAlerts()
  redirect(`/visits/${data}?booked=1`)
}

async function patient(link: string, name: string, args: Record<string, unknown>, message: string): Promise<Result> {
  const { error } = await createPublicClient().rpc(name, { p_link: link, ...args })
  if (error) return { ok: false, message: explain(error) }
  if (name !== 'patient_did_exercise') await sendAlerts()
  revalidatePath(`/visits/${link}`)
  return { ok: true, message }
}
export const acceptPlan = async (link: string, plan: string, _: Result, __: FormData) => patient(link, 'patient_accept_plan', { p_plan: plan }, 'Accepted.')
export const askChange = async (link: string, plan: string, _: Result, form: FormData) => patient(link, 'patient_ask_change', { p_plan: plan, p_message: text(form, 'message') }, 'Sent.')
export const cancelMyVisit = async (link: string, visit: string, _: Result, __: FormData) => patient(link, 'patient_cancel_visit', { p_visit: visit }, 'Cancelled.')
export const moveMyVisit = async (link: string, visit: string, starts: string) => patient(link, 'patient_move_visit', { p_visit: visit, p_starts_at: starts }, 'Your visit is booked.')
export const sendHealth = async (link: string, _: Result, form: FormData) =>
  patient(link, 'patient_save_health', { p_conditions: text(form, 'conditions'), p_medicines: text(form, 'medicines'), p_allergies: text(form, 'allergies'), p_other: text(form, 'other'), p_contact: text(form, 'contact') }, 'Thank you. The people who treat you can read it.')
export const didExercise = async (link: string, exercise: string, done: boolean) => patient(link, 'patient_did_exercise', { p_exercise: exercise, p_done: done }, '')
