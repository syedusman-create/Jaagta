'use server'

import { revalidatePath } from 'next/cache'

import { NOT_CHANGED } from '@/lib/backend/messages'
import { createClient } from '@/lib/backend/server'

export type AgencyInviteState = { ok: boolean; message: string; path?: string }

// The database allows both only for the people at Jaagta.
export async function inviteAgency(_previous: AgencyInviteState, form: FormData): Promise<AgencyInviteState> {
  const name = String(form.get('agency_name') ?? '').trim()
  if (!name) return { ok: false, message: 'Enter the agency’s name.' }
  const backend = await createClient()
  const { data, error } = await backend.from('agency_invites').insert({ agency_name: name }).select('code').single()
  if (error) return { ok: false, message: `The invite could not be made: ${error.message}` }

  revalidatePath('/dashboard/agencies')
  return { ok: true, message: `Send this link to ${name}. It works once, for 7 days.`, path: `/start/${data.code}` }
}

export async function cancelInvite(id: string): Promise<{ ok: boolean; message: string }> {
  const backend = await createClient()
  const { data, error } = await backend.from('agency_invites').delete().eq('id', id).select('id')
  if (error || !data?.length) return { ok: false, message: error?.message ?? NOT_CHANGED }

  revalidatePath('/dashboard/agencies')
  return { ok: true, message: '' }
}
