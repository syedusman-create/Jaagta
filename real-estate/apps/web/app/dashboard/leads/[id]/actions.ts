'use server'

import { revalidatePath } from 'next/cache'

import type {
  LeadPriority,
  LeadTemperature,
  TableUpdate,
} from '@realestate-crm/database'

import { createClient } from '@/lib/backend/server'
import { NOT_CHANGED } from '@/lib/backend/messages'
import type { LeadActionState } from '@/lib/crm/leads/types'

const priorities = new Set<LeadPriority>([
  'low',
  'normal',
  'high',
  'urgent',
])

const temperatures = new Set<LeadTemperature>([
  'cold',
  'warm',
  'hot',
])

const requirementTypes = new Set([
  'buy',
  'rent',
  'resale',
  'lease',
])

const purposes = new Set([
  '',
  'end_use',
  'investment',
  'rental_income',
  'resale',
])

const furnishings = new Set([
  '',
  'unfurnished',
  'semi_furnished',
  'fully_furnished',
])

function text(value: FormDataEntryValue | null) {
  return typeof value === 'string'
    ? value.trim()
    : ''
}

function numberOrNull(value: string) {
  if (!value) {
    return null
  }

  const parsed = Number(value)

  if (!Number.isFinite(parsed) || parsed < 0) {
    return Number.NaN
  }

  return parsed
}

async function currentUser() {
  const backend = await createClient()

  const { data: claims } =
    await backend.auth.getClaims()

  const userId = claims?.claims.sub

  if (!userId) {
    throw new Error('Authentication required')
  }

  const { data: user, error } = await backend
    .from('users')
    .select('id, role, tenant_code')
    .eq('id', userId)
    .maybeSingle()

  if (error || !user) {
    throw new Error('CRM user profile not found')
  }

  return {
    backend,
    userId,
    user,
  }
}

export async function updateLead(
  _state: LeadActionState,
  formData: FormData,
): Promise<LeadActionState> {
  try {
    const { backend } = await currentUser()

    const leadId = text(formData.get('lead_id'))
    const priority = text(formData.get('priority'))
    const temperature = text(
      formData.get('temperature'),
    )
    const notes = text(formData.get('notes'))

    if (!leadId) {
      return {
        ok: false,
        message: 'The buyer is missing. Reload the page.',
      }
    }

    if (
      !priorities.has(priority as LeadPriority) ||
      !temperatures.has(temperature as LeadTemperature)
    ) {
      return {
        ok: false,
        message: 'Some of these details aren’t valid.',
      }
    }

    const { data: lead, error: leadError } =
      await backend
        .from('leads')
        .select('id')
        .eq('id', leadId)
        .maybeSingle()

    if (leadError || !lead) {
      return {
        ok: false,
        message: 'This buyer doesn’t exist, or isn’t yours to open.',
      }
    }

    const payload: TableUpdate<'leads'> = {
      priority: priority as LeadPriority,
      temperature: temperature as LeadTemperature,
      notes: notes || null,
    }

    const { data: changed, error } = await backend
      .from('leads')
      .update(payload)
      .eq('id', leadId)
      .select('id')

    if (error) {
      return {
        ok: false,
        message: error.message,
      }
    }

    if (!changed?.length) {
      return {
        ok: false,
        message: NOT_CHANGED,
      }
    }

    revalidatePath(
      `/dashboard/leads/${leadId}`,
    )
    revalidatePath('/dashboard/leads')
    revalidatePath('/dashboard')

    return {
      ok: true,
      message: 'Buyer saved.',
    }
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error
          ? error.message
          : 'The buyer couldn’t be saved.',
    }
  }
}

export async function updateRequirement(
  _state: LeadActionState,
  formData: FormData,
): Promise<LeadActionState> {
  try {
    const { backend, userId } =
      await currentUser()

    const leadId = text(formData.get('lead_id'))
    const requirementType = text(
      formData.get('requirement_type'),
    )
    const purpose = text(formData.get('purpose'))
    const furnishing = text(
      formData.get('furnishing'),
    )

    if (!leadId) {
      return {
        ok: false,
        message: 'The buyer is missing. Reload the page.',
      }
    }

    if (
      !requirementTypes.has(requirementType) ||
      !purposes.has(purpose) ||
      !furnishings.has(furnishing)
    ) {
      return {
        ok: false,
        message: 'Requirement values are invalid.',
      }
    }

    const numeric = {
      bedrooms_min: numberOrNull(
        text(formData.get('bedrooms_min')),
      ),
      bedrooms_max: numberOrNull(
        text(formData.get('bedrooms_max')),
      ),
      budget_min: numberOrNull(
        text(formData.get('budget_min')),
      ),
      budget_max: numberOrNull(
        text(formData.get('budget_max')),
      ),
      area_min_sqft: numberOrNull(
        text(formData.get('area_min_sqft')),
      ),
      area_max_sqft: numberOrNull(
        text(formData.get('area_max_sqft')),
      ),
      bathrooms_min: numberOrNull(
        text(formData.get('bathrooms_min')),
      ),
      parking_required: numberOrNull(
        text(formData.get('parking_required')),
      ),
    }

    if (
      Object.values(numeric).some(
        (value) => Number.isNaN(value),
      )
    ) {
      return {
        ok: false,
        message:
          'Numeric requirement values are invalid.',
      }
    }

    if (
      numeric.bedrooms_min != null &&
      numeric.bedrooms_max != null &&
      numeric.bedrooms_min >
        numeric.bedrooms_max
    ) {
      return {
        ok: false,
        message:
          'Minimum bedrooms cannot exceed maximum.',
      }
    }

    if (
      numeric.budget_min != null &&
      numeric.budget_max != null &&
      numeric.budget_min > numeric.budget_max
    ) {
      return {
        ok: false,
        message:
          'Minimum budget cannot exceed maximum.',
      }
    }

    if (
      numeric.area_min_sqft != null &&
      numeric.area_max_sqft != null &&
      numeric.area_min_sqft >
        numeric.area_max_sqft
    ) {
      return {
        ok: false,
        message:
          'Minimum area cannot exceed maximum.',
      }
    }

    const { data: lead, error: leadError } =
      await backend
        .from('leads')
        .select('id, assigned_user_id')
        .eq('id', leadId)
        .maybeSingle()

    if (leadError || !lead) {
      return {
        ok: false,
        message:
          'This buyer doesn’t exist, or isn’t yours to open.',
      }
    }

    if (
      lead.assigned_user_id &&
      lead.assigned_user_id !== userId
    ) {
      const { data: canManage } =
        await backend.rpc(
          'crm_can_manage_tenant',
        )

      if (!canManage) {
        return {
          ok: false,
          message:
            'You can only change buyers assigned to you.',
        }
      }
    }

    const payload = {
      lead_id: leadId,
      requirement_type:
        requirementType as 'buy' | 'rent' | 'resale' | 'lease',
      purpose:
        purpose === ''
          ? null
          : (purpose as
              | 'end_use'
              | 'investment'
              | 'rental_income'
              | 'resale'),
      ...numeric,
      furnishing:
        furnishing === ''
          ? null
          : (furnishing as
              | 'unfurnished'
              | 'semi_furnished'
              | 'fully_furnished'),
      preferred_facing:
        text(formData.get('preferred_facing')) ||
        null,
      possession_before:
        text(formData.get('possession_before')) ||
        null,
      notes:
        text(formData.get('notes')) || null,
      is_active: true,
      updated_at: new Date().toISOString(),
    }

    const { data: existing } =
      await backend
        .from('requirements')
        .select('id')
        .eq('lead_id', leadId)
        .eq('is_active', true)
        .order('created_at', {
          ascending: false,
        })
        .limit(1)
        .maybeSingle()

    const mutation = existing
      ? await backend
          .from('requirements')
          .update(payload)
          .eq('id', existing.id)
      : await backend
          .from('requirements')
          .insert(payload)

    if (mutation.error) {
      return {
        ok: false,
        message: mutation.error.message,
      }
    }

    revalidatePath(
      `/dashboard/leads/${leadId}`,
    )

    return {
      ok: true,
      message: 'Buyer requirement saved.',
    }
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error
          ? error.message
          : 'Unable to save requirement.',
    }
  }
}

export async function reassignLead(
  _state: LeadActionState,
  formData: FormData,
): Promise<LeadActionState> {
  try {
    const { backend } = await currentUser()

    const leadId = text(formData.get('lead_id'))
    const assignedUserId = text(
      formData.get('assigned_user_id'),
    )
    const reason =
      text(formData.get('reason')) || null

    if (!leadId || !assignedUserId) {
      return {
        ok: false,
        message: 'Select an active agent.',
      }
    }

    const { error } = await backend.rpc(
      'reassign_lead',
      {
        p_lead_id: leadId,
        p_new_assigned_user_id:
          assignedUserId,
        p_reason: reason,
      },
    )

    if (error) {
      return {
        ok: false,
        message: error.message,
      }
    }

    revalidatePath(
      `/dashboard/leads/${leadId}`,
    )
    revalidatePath('/dashboard/leads')
    revalidatePath('/dashboard')

    return {
      ok: true,
      message: 'Buyer moved to the new person.',
    }
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error
          ? error.message
          : 'The buyer couldn’t be moved.',
    }
  }
}

export async function refreshRecommendations(
  leadId: string,
) {
  const { backend } = await currentUser()

  if (!leadId) {
    throw new Error('The buyer is missing. Reload the page.')
  }

  const { data: lead, error: leadError } =
    await backend
      .from('leads')
      .select('id')
      .eq('id', leadId)
      .maybeSingle()

  if (leadError || !lead) {
    throw new Error(
      'This buyer doesn’t exist, or isn’t yours to open.',
    )
  }

  const { error } = await backend.rpc(
    'run_property_recommendations',
    {
      p_lead_id: leadId,
      p_limit: 20,
    },
  )

  if (error) {
    throw new Error(error.message)
  }

  revalidatePath(
    `/dashboard/leads/${leadId}`,
  )
}

const outcomes = new Set(['connected', 'no_answer', 'busy', 'callback_requested', 'wrong_number'])

export async function logCall(
  previous: LeadActionState & { saved: number },
  formData: FormData,
): Promise<LeadActionState & { saved: number }> {
  const failed = (message: string) => ({ ok: false, message, saved: previous.saved })
  const { backend } = await currentUser()
  const leadId = text(formData.get('lead_id'))
  const outcome = text(formData.get('outcome'))
  const next = text(formData.get('next_at'))

  if (!outcomes.has(outcome)) return failed('Choose what happened.')

  // The form sends Indian time with no zone; the server's own clock is UTC
  const nextAt = next ? new Date(`${next}+05:30`) : null
  if (nextAt && !(nextAt.getTime() > Date.now())) return failed('Choose a follow-up time in the future.')

  const { error } = await backend.rpc('log_call', {
    p_lead_id: leadId,
    p_outcome: outcome,
    p_notes: text(formData.get('notes')) || null,
    p_next_at: nextAt?.toISOString() ?? null,
  })
  if (error) return failed(error.message)

  revalidatePath('/dashboard', 'layout')
  return { ok: true, message: nextAt ? 'Call saved and follow-up planned.' : 'Call saved.', saved: previous.saved + 1 }
}
