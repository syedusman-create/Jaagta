'use server'

import { sendEnquiryAlerts } from '@/lib/alerts/send'
import { createPublicClient } from '@/lib/backend/public'

export type EnquiryState = { ok: boolean; message: string }

export async function sendEnquiry(slug: string, _previous: EnquiryState, form: FormData): Promise<EnquiryState> {
  const text = (name: string) => String(form.get(name) ?? '').trim()

  // People can't see this field; only form-filling programs complete it.
  if (text('website')) return { ok: true, message: '' }

  const { error } = await createPublicClient().rpc('send_enquiry', {
    p_slug: slug,
    p_name: text('name'),
    p_phone: text('phone'),
    p_message: text('message') || null,
    p_listing_id: text('listing_id') || null,
  })

  if (!error) {
    await sendEnquiryAlerts()
    return { ok: true, message: '' }
  }

  // P0001 is a message written for the visitor, in send_enquiry().
  return {
    ok: false,
    message: error.code === 'P0001' ? error.message : 'Your enquiry could not be sent. Please try again, or call.',
  }
}
