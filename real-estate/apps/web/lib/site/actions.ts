'use server'

import { sendEnquiryAlerts } from '@/lib/alerts/send'
import { createPublicClient } from '@/lib/backend/public'

export type EnquiryState = { ok: boolean; message: string }

const text = (form: FormData, name: string) => String(form.get(name) ?? '').trim()

async function send(name: string, values: Record<string, unknown>, form: FormData): Promise<EnquiryState> {
  // People can't see this field; only form-filling programs complete it.
  if (text(form, 'website')) return { ok: true, message: '' }
  const { error } = await createPublicClient().rpc(name, { p_name: text(form, 'name'), p_phone: text(form, 'phone'), p_message: text(form, 'message') || null, ...values })
  if (!error) {
    await sendEnquiryAlerts()
    return { ok: true, message: '' }
  }
  // P0001 is a message written for the visitor, in the database function.
  return { ok: false, message: error.code === 'P0001' ? error.message : 'This could not be sent. Please try again, or call.' }
}

export const sendEnquiry = async (slug: string, _: EnquiryState, form: FormData) =>
  send('send_enquiry', {
    p_slug: slug, p_listing_id: text(form, 'listing_id') || null,
    // The project the visitor was reading about, as the first line of the message
    p_message: [text(form, 'project') && `About ${text(form, 'project').slice(0, 150)}.`, text(form, 'message')].filter(Boolean).join('\n') || null,
  }, form)

export async function requestVisit(slug: string, listing: string, _: EnquiryState, form: FormData): Promise<EnquiryState> {
  const day = text(form, 'day')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return { ok: false, message: 'Choose a day.' }
  return send('request_visit', { p_slug: slug, p_listing_id: listing, p_day: day, p_part: text(form, 'part') }, form)
}

export const sendOwner = async (slug: string, _: EnquiryState, form: FormData) =>
  send('send_owner_enquiry', { p_slug: slug, p_wants: text(form, 'wants'), p_property: text(form, 'property'), p_area: text(form, 'area') }, form)
