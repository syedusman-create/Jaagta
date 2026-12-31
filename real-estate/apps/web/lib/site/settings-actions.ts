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

  const since = Number(text('agent_since'))
  if (text('agent_since') && !(since >= 1950 && since <= new Date().getFullYear())) return failed('Check the year you started.')

  // A pasted link to the profile works as well as the name
  const instagram = text('instagram').replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/[/?].*$/, '')
  if (instagram && !/^[A-Za-z0-9._]{1,30}$/.test(instagram)) return failed('Check the Instagram name.')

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
    agent_name: text('agent_name') || null,
    agent_since: since || null,
    languages: text('languages') || null,
    office_address: text('office_address') || null,
    takes_owners: form.get('takes_owners') === 'on',
    theme: text('theme') === 'green' ? 'green' : 'navy',
    instagram: instagram || null,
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

type Kind = 'site_areas' | 'site_questions'
const FIELDS = { site_areas: ['name', 'about'], site_questions: ['question', 'answer'] } as const

async function saveEntry(kind: Kind, id: string | null, form: FormData): Promise<SiteSettingsState> {
  const values = Object.fromEntries(FIELDS[kind].map((name) => [name, String(form.get(name) ?? '').trim()]))
  const table = (await createClient()).from(kind) as any
  const { data, error } = await (id ? table.update(values).eq('id', id) : table.insert(values)).select('id')
  if (error) return failed(error.code === '23505' ? 'You already have this area.' : error.code === '42501' ? NOT_CHANGED : error.code === '23514' ? 'Fill in both, and keep them shorter.' : error.message)
  if (!data?.length) return failed(NOT_CHANGED)
  revalidatePath('/dashboard/website')
  return { ok: true, message: 'Saved.' }
}
export const saveArea = async (id: string | null, _: SiteSettingsState, form: FormData) => saveEntry('site_areas', id, form)
export const saveQuestion = async (id: string | null, _: SiteSettingsState, form: FormData) => saveEntry('site_questions', id, form)

export async function removeEntry(kind: Kind, id: string): Promise<SiteSettingsState> {
  if (!(kind in FIELDS)) return failed(NOT_CHANGED)
  const { data, error } = await (await createClient()).from(kind).delete().eq('id', id).select('id')
  if (error || !data?.length) return failed(error?.message ?? NOT_CHANGED)
  revalidatePath('/dashboard/website')
  return { ok: true, message: '' }
}
