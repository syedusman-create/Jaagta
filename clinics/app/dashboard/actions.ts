'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

import { createClient } from '@/lib/backend/server'
import { explain, type Result } from '@/lib/result'
import { at, isDay, toMinutes } from '@/lib/time'

const text = (form: FormData, name: string) => String(form.get(name) ?? '').trim()

async function run(name: string, args: Record<string, unknown>, message = 'Saved.'): Promise<Result> {
  const { error } = await (await createClient()).rpc(name, args)
  if (error) return { ok: false, message: explain(error) }
  revalidatePath('/dashboard', 'layout')
  return { ok: true, message }
}

function moment(form: FormData) {
  const day = text(form, 'day')
  const minute = toMinutes(text(form, 'time'))
  return isDay(day) && !Number.isNaN(minute) ? at(day, minute) : null
}
const NO_TIME: Result = { ok: false, message: 'Choose a day and a time.' }

export const startVisit = async (id: string, _: Result, form: FormData) => run('start_visit', { p_visit: id, p_code: text(form, 'code') || null }, 'The visit has started.')
export const missVisit = async (id: string, _: Result, __: FormData) => run('miss_visit', { p_visit: id })
export const cancelVisit = async (id: string, ask: boolean, _: Result, __: FormData) => run('cancel_visit', { p_visit: id, p_ask: ask })
export const setPaid = async (id: string, _: Result, form: FormData) => run('set_paid', { p_visit: id, p_by: text(form, 'by') || null })
export const setPlanPaid = async (id: string, _: Result, form: FormData) => run('set_plan_paid', { p_plan: id, p_by: text(form, 'by') || 'other' })
export const closePlan = async (id: string, _: Result, form: FormData) => run('close_plan', { p_plan: id, p_advice: text(form, 'advice') })

export async function moveVisit(id: string, _: Result, form: FormData): Promise<Result> {
  const to = moment(form)
  return to ? run('move_visit', { p_visit: id, p_starts_at: to }, 'Moved. Tell the patient, because no message is sent.') : NO_TIME
}

export async function finishVisit(id: string, _: Result, form: FormData): Promise<Result> {
  const score = text(form, 'score')
  return run('finish_visit', { p_visit: id, p_note: text(form, 'note'), p_advice: text(form, 'advice'), p_score: score === '' ? null : Number(score) })
}

export async function bookVisit(patient: string, _: Result, form: FormData): Promise<Result> {
  const starts = moment(form)
  if (!starts) return NO_TIME
  const [service, place] = text(form, 'service').split(' ')
  return run('book_visit', { p_patient: patient, p_professional: text(form, 'professional'), p_service: service, p_place: place, p_starts_at: starts, p_reason: text(form, 'reason') || null }, 'Booked.')
}

export async function markSeen(id: string) {
  const { error } = await (await createClient()).from('updates').update({ seen_at: new Date().toISOString() }).eq('id', id)
  if (error) throw new Error(error.message)
  revalidatePath('/dashboard', 'layout')
}

const patientFields = (form: FormData) => ({
  name: text(form, 'name').replace(/\s+/g, ' '),
  phone: text(form, 'phone').replace(/[^\d+]/g, ''),
  address: text(form, 'address') || null,
  area: text(form, 'area') || null,
  home_notes: text(form, 'home_notes') || null,
})
const checkPatient = (fields: ReturnType<typeof patientFields>) =>
  fields.name.length < 2 ? 'Enter the patient’s name.' : !/^\+?\d{10,15}$/.test(fields.phone) ? 'Enter a phone number with at least 10 digits.' : null

export async function addPatient(_: Result, form: FormData): Promise<Result> {
  const fields = patientFields(form)
  const wrong = checkPatient(fields)
  if (wrong) return { ok: false, message: wrong }
  const backend = await createClient()
  const [{ data: practice }, { data: { user } }] = await Promise.all([backend.rpc('my_practice'), backend.auth.getUser()])
  const { data, error } = await backend.from('patients').insert({ ...fields, practice_id: practice, created_by: user?.id }).select('id').single()
  if (error) return { ok: false, message: explain(error) }
  revalidatePath('/dashboard', 'layout')
  redirect(`/dashboard/patients/${data.id}`)
}

export async function savePatient(id: string, _: Result, form: FormData): Promise<Result> {
  const fields = patientFields(form)
  const wrong = checkPatient(fields)
  if (wrong) return { ok: false, message: wrong }
  const { data, error } = await (await createClient()).from('patients').update(fields).eq('id', id).select('id')
  if (error || !data?.length) return { ok: false, message: error ? explain(error) : 'Nothing was changed.' }
  revalidatePath('/dashboard', 'layout')
  return { ok: true, message: 'Saved.' }
}

export async function joinPatients(keep: string, drop: string, _: Result, __: FormData): Promise<Result> {
  const result = await run('join_patients', { p_keep: keep, p_drop: drop })
  if (result.ok) redirect(`/dashboard/patients/${keep}`)
  return result
}
export const newPatientLink = async (id: string, _: Result, __: FormData) => run('new_patient_link', { p_patient: id }, 'The old link no longer works. Send the new one.')

export type PlanInput = {
  patient: string; professional: string; title: string; goal: string; place: string; minutes: number; fee: number; visits: number
  weekdays: number[]; every: number; starts: number; first: string; pay: string
}
export type PlannedVisit = { number: number; starts_at: string; is_free: boolean }

export async function previewPlan(plan: PlanInput): Promise<PlannedVisit[]> {
  const { data, error } = await (await createClient()).rpc('plan_preview', {
    p_professional: plan.professional, p_place: plan.place, p_minutes: plan.minutes, p_weekdays: plan.weekdays.join(','), p_every: plan.every,
    p_starts: plan.starts, p_first: plan.first, p_visits: plan.visits,
  })
  if (error) throw new Error(error.message)
  return data as PlannedVisit[]
}

export async function sendPlan(plan: PlanInput, agreed: boolean, replaces: string | null): Promise<Result> {
  const result = await run('send_plan', {
    p_patient: plan.patient, p_professional: plan.professional, p_title: plan.title, p_goal: plan.goal, p_place: plan.place, p_minutes: plan.minutes, p_fee: plan.fee,
    p_visits: plan.visits, p_weekdays: plan.weekdays.join(','), p_every: plan.every, p_starts: plan.starts, p_first: plan.first, p_pay: plan.pay, p_agreed: agreed, p_replaces: replaces,
  })
  if (result.ok) redirect(`/dashboard/patients/${plan.patient}`)
  return result
}
