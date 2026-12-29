'use server'

import { revalidatePath } from 'next/cache'

import { createClient } from '@/lib/backend/server'
import { NOT_CHANGED } from '@/lib/backend/messages'
import type { DealActionState } from '@/lib/crm/deals/types'

const failed = (message: string): DealActionState => ({ ok: false, message })

/** Saves a buyer's stage and the sale that goes with it. The database keeps the lead, the deal and the home in step. */
export async function saveSale(_previous: DealActionState, form: FormData): Promise<DealActionState> {
  const text = (name: string) => String(form.get(name) ?? '').trim()
  const backend = await createClient()
  const leadId = text('lead_id')
  const stageId = text('stage_id')

  if (!stageId) {
    const { data, error } = await backend.from('leads').update({ status_id: null }).eq('id', leadId).select('id')
    if (error) return failed(error.message)
    if (!data?.length) return failed(NOT_CHANGED)
  } else {
    const { data: stage, error: stageError } = await backend.from('pipeline_stages').select('stage_type').eq('id', stageId).maybeSingle()
    if (stageError) return failed(stageError.message)
    if (!stage) return failed('Choose a stage.')

    const lostReason = text('lost_reason')
    if (stage.stage_type === 'closed_lost' && !lostReason) return failed('Write why it was lost.')
    if (['under_contract', 'closed_won'].includes(stage.stage_type) && !text('unit_id')) {
      return failed('Choose the home this buyer is taking.')
    }

    const { data: dealId, error: openError } = await backend.rpc('ensure_lead_deal', { p_lead_id: leadId })
    if (openError) return failed(openError.message)

    const values: Record<string, unknown> = {
      stage_id: stageId,
      unit_id: text('unit_id') || null,
      deal_value: text('deal_value') ? Number(text('deal_value')) : null,
      status: form.get('paused') === 'on' ? 'paused' : 'open',
      lost_reason: lostReason || null,
    }
    // Not on the form once a sale is closed, and then it stays as it was
    if (form.has('expected_close_date')) values.expected_close_date = text('expected_close_date') || null

    const { data, error } = await backend.from('deals').update(values).eq('id', dealId).select('id')
    if (error) return failed(error.message)
    if (!data?.length) return failed(NOT_CHANGED)
  }

  revalidatePath('/dashboard', 'layout')
  return { ok: true, message: 'Saved.' }
}
