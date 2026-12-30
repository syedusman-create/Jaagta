'use server'

import { revalidatePath } from 'next/cache'

import { NOT_CHANGED } from '@/lib/backend/messages'
import { createClient } from '@/lib/backend/server'

export type OwnerState = { ok: boolean; message: string }

export async function saveOwner(id: string, _: OwnerState, form: FormData): Promise<OwnerState> {
  const { data, error } = await (await createClient())
    .from('owner_enquiries')
    .update({ status: String(form.get('status') ?? 'new'), notes: String(form.get('notes') ?? '').trim() || null })
    .eq('id', id)
    .select('id')
  if (error) return { ok: false, message: error.message }
  if (!data?.length) return { ok: false, message: NOT_CHANGED }
  revalidatePath('/dashboard/owners')
  return { ok: true, message: 'Saved.' }
}
