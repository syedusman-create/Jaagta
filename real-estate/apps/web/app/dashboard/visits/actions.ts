'use server'

import { revalidatePath } from 'next/cache'

import { createClient } from '@/lib/backend/server'

export type VisitState = { ok: boolean; message: string; saved: number }

const text = (form: FormData, name: string) => String(form.get(name) ?? '').trim()

export async function saveVisit(previous: VisitState, form: FormData): Promise<VisitState> {
  const failed = (message: string) => ({ ok: false, message, saved: previous.saved })
  // The form sends Indian time with no zone; the server's own clock is UTC
  const start = new Date(`${text(form, 'starts_at')}+05:30`)
  if (Number.isNaN(start.getTime())) return failed('Choose a date and time.')

  const visitId = text(form, 'visit_id')
  const backend = await createClient()
  const { error } = await backend.rpc('save_visit', {
    p_lead_id: text(form, 'lead_id'),
    p_starts_at: start.toISOString(),
    p_minutes: Number(text(form, 'minutes')) || 60,
    p_unit_ids: form.getAll('unit_id').join(','),
    p_meeting_point: text(form, 'meeting_point') || null,
    p_notes: text(form, 'notes') || null,
    p_visit_id: visitId || null,
  })
  if (error) return failed(error.message)

  revalidatePath('/dashboard', 'layout')
  return { ok: true, message: visitId ? 'Visit changed.' : 'Visit booked.', saved: previous.saved + 1 }
}

export async function finishVisit(previous: VisitState, form: FormData): Promise<VisitState> {
  const backend = await createClient()
  const { error } = await backend.rpc('finish_visit', {
    p_visit_id: text(form, 'visit_id'),
    p_status: text(form, 'status'),
    p_feedback: text(form, 'feedback') || null,
  })
  if (error) return { ok: false, message: error.message, saved: previous.saved }

  revalidatePath('/dashboard', 'layout')
  return { ok: true, message: 'Saved.', saved: previous.saved + 1 }
}
