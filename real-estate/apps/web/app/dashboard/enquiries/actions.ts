'use server'

import { revalidatePath } from 'next/cache'

import { createClient } from '@/lib/backend/server'

export async function markReplied(leadId: string): Promise<{ error: string | null }> {
  const backend = await createClient()
  const { error } = await backend.rpc('mark_enquiry_replied', { p_lead_id: leadId })
  if (error) return { error: error.message }

  revalidatePath('/dashboard/enquiries')
  revalidatePath('/dashboard/tasks')
  return { error: null }
}
