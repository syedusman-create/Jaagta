'use server'

import { revalidatePath } from 'next/cache'

import { NOT_CHANGED } from '@/lib/backend/messages'
import { createClient } from '@/lib/backend/server'

export type SettingsState = { ok: boolean; message: string }

export async function saveProfile(_previous: SettingsState, form: FormData): Promise<SettingsState> {
  const backend = await createClient()
  const { error } = await backend.rpc('update_my_profile', { p_full_name: String(form.get('full_name') ?? ''), p_phone: String(form.get('phone') ?? '') })
  if (error) return { ok: false, message: error.message }
  revalidatePath('/dashboard', 'layout')
  return { ok: true, message: 'Saved.' }
}

export async function saveAgency(_previous: SettingsState, form: FormData): Promise<SettingsState> {
  const name = String(form.get('name') ?? '').trim()
  if (!name || name.length > 120) return { ok: false, message: 'Enter a name of up to 120 letters.' }
  const backend = await createClient()
  const { data: tenant } = await backend.rpc('crm_current_tenant_id')
  const { data, error } = await backend.from('tenants').update({ name }).eq('id', tenant).select('id')
  if (error) return { ok: false, message: error.message }
  if (!data?.length) return { ok: false, message: NOT_CHANGED }
  revalidatePath('/dashboard', 'layout')
  return { ok: true, message: 'Saved.' }
}
