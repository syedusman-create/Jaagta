'use server'

import { revalidatePath } from 'next/cache'

import { createClient } from '@/lib/backend/server'
import { NOT_CHANGED } from '@/lib/backend/messages'
import { siteAddress } from '@/lib/site/types'

export type SiteSettingsState = { ok: boolean; message: string }

const failed = (message: string): SiteSettingsState => ({ ok: false, message })

export async function saveSite(_previous: SiteSettingsState, form: FormData): Promise<SiteSettingsState> {
  const text = (name: string) => String(form.get(name) ?? '').trim()
  const backend = await createClient()

  const slug = siteAddress(text('slug'))

  if (slug.length < 3) return failed('Choose an address with 3 to 40 letters or numbers.')
  for (const name of ['phone', 'whatsapp']) {
    const digits = text(name).replace(/\D/g, '').length
    if (text(name) && (digits < 10 || digits > 15)) return failed(`Check the ${name === 'phone' ? 'phone' : 'WhatsApp'} number.`)
  }

  const values = {
    slug,
    is_published: form.get('is_published') === 'on',
    headline: text('headline') || null,
    about: text('about') || null,
    areas: text('areas') || null,
    phone: text('phone') || null,
    whatsapp: text('whatsapp') || null,
    email: text('email') || null,
    rera_number: text('rera_number') || null,
  }

  const { data: existing, error: readError } = await backend.from('agency_sites').select('tenant_id').maybeSingle()
  if (readError) return failed(readError.message)

  const { data: saved, error } = existing
    ? await backend.from('agency_sites').update(values).eq('tenant_id', existing.tenant_id).select('tenant_id')
    : await backend.from('agency_sites').insert(values).select('tenant_id')

  if (error?.code === '23505') return failed('Another agency already uses this address. Try a different one.')
  if (error?.code === '23514' && error.message.includes('slug')) return failed('This address is reserved. Try a different one.')
  if (error) return failed(error.code === '42501' ? NOT_CHANGED : error.message)
  if (!saved?.length) return failed(NOT_CHANGED)

  revalidatePath('/dashboard/website')
  return { ok: true, message: values.is_published ? 'Saved. Your website is online.' : 'Saved. Your website is still hidden.' }
}
