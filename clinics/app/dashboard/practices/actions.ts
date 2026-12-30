'use server'

import { revalidatePath } from 'next/cache'

import { NOT_CHANGED } from '@/lib/backend/messages'
import { createClient } from '@/lib/backend/server'

export type PracticeInviteState = { ok: boolean; message: string; path?: string }

// The database allows both only for the people at Jaagta.
export async function invitePractice(_previous: PracticeInviteState, form: FormData): Promise<PracticeInviteState> {
  const name = String(form.get('practice_name') ?? '').trim()
  if (!name) return { ok: false, message: 'Enter the clinic’s name.' }
  const backend = await createClient()
  const { data, error } = await backend.from('practice_invites').insert({ practice_name: name }).select('code').single()
  if (error) return { ok: false, message: `The invite could not be made: ${error.message}` }

  revalidatePath('/dashboard/practices')
  return { ok: true, message: `Send this link to ${name}. It works once, for 7 days.`, path: `/start/${data.code}` }
}

export async function cancelInvite(id: string): Promise<{ ok: boolean; message: string }> {
  const backend = await createClient()
  const { data, error } = await backend.from('practice_invites').delete().eq('id', id).select('id')
  if (error || !data?.length) return { ok: false, message: error?.message ?? NOT_CHANGED }

  revalidatePath('/dashboard/practices')
  return { ok: true, message: '' }
}
