'use server'

import { revalidatePath } from 'next/cache'

import { createClient } from '@/lib/backend/server'
import { NOT_CHANGED } from '@/lib/backend/messages'

import type { TeamActionState } from './types'

function textValue(
  formData: FormData,
  field: string,
): string {
  return String(
    formData.get(field) ?? '',
  ).trim()
}

function optionalValue(
  formData: FormData,
  field: string,
): string | null {
  const value = textValue(formData, field)

  return value || null
}

function validateRole(
  role: string,
): string {
  const normalized = role.trim().toLowerCase()

  if (!normalized) {
    throw new Error('Role is required.')
  }

  return normalized
}

async function requireAuthenticatedUser(
  backend: Awaited<ReturnType<typeof createClient>>,
) {
  const {
    data: { user },
    error,
  } = await backend.auth.getUser()

  if (error || !user) {
    throw new Error(
      'You must be signed in to manage team members.',
    )
  }

  return user
}

export async function inviteTeamMember(
  _previousState: TeamActionState,
  formData: FormData,
): Promise<TeamActionState> {
  try {
    const backend = await createClient()

    await requireAuthenticatedUser(backend)

    const fullName = textValue(formData, 'full_name')

    if (!fullName) {
      return {
        ok: false,
        message: 'Full name is required.',
      }
    }

    // The database checks that this person may invite, and to which role.
    const { data, error } = await backend
      .from('team_invites')
      .insert({
        full_name: fullName,
        email: optionalValue(formData, 'email'),
        phone: optionalValue(formData, 'phone'),
        role: validateRole(textValue(formData, 'role')),
      })
      .select('code')
      .single()

    if (error) {
      return {
        ok: false,
        message:
          'The invite could not be made. Only managers can invite, and only an admin can invite another admin.',
      }
    }

    revalidatePath('/dashboard/team')

    return {
      ok: true,
      message: `Send this link to ${fullName}. It works once, for 7 days.`,
      invitePath: `/join/${data.code}`,
    }
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error
          ? error.message
          : 'The invite could not be made.',
    }
  }
}

export async function updateTeamMember(
  _previousState: TeamActionState,
  formData: FormData,
): Promise<TeamActionState> {
  try {
    const backend = await createClient()

    await requireAuthenticatedUser(
      backend,
    )

    const memberId = textValue(
      formData,
      'member_id',
    )

    const fullName = textValue(
      formData,
      'full_name',
    )

    const email = optionalValue(
      formData,
      'email',
    )

    const phone = optionalValue(
      formData,
      'phone',
    )

    const role = validateRole(
      textValue(formData, 'role'),
    )

    if (!memberId) {
      return {
        ok: false,
        message: 'Team member ID is required.',
      }
    }

    if (!fullName) {
      return {
        ok: false,
        message: 'Full name is required.',
      }
    }

    const { data: changed, error } = await backend
      .from('users')
      .update({
        full_name: fullName,
        email,
        phone,
        role,
        updated_at: new Date().toISOString(),
      })
      .eq('id', memberId)
      .select('id')

    if (error) {
      return {
        ok: false,
        message: `Unable to update team member: ${error.message}`,
      }
    }

    if (!changed?.length) {
      return {
        ok: false,
        message: NOT_CHANGED,
      }
    }

    revalidatePath(
      '/dashboard/team',
    )

    return {
      ok: true,
      message:
        'Team member updated successfully.',
      memberId,
    }
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error
          ? error.message
          : 'Unable to update team member.',
    }
  }
}

export async function toggleTeamMemberStatus(
    _previousState: TeamActionState,
  formData: FormData,
): Promise<TeamActionState> {
  try {
    const backend = await createClient()

    await requireAuthenticatedUser(
      backend,
    )

    const memberId = textValue(
      formData,
      'member_id',
    )

    const nextStatus =
      textValue(formData, 'is_active') ===
      'true'

    if (!memberId) {
      return {
        ok: false,
        message: 'Team member ID is required.',
      }
    }

    const { data: changed, error } = await backend
      .from('users')
      .update({
        is_active: nextStatus,
        updated_at: new Date().toISOString(),
      })
      .eq('id', memberId)
      .select('id')

    if (error) {
      return {
        ok: false,
        message: `Unable to update member status: ${error.message}`,
      }
    }

    if (!changed?.length) {
      return {
        ok: false,
        message: NOT_CHANGED,
      }
    }

    revalidatePath(
      '/dashboard/team',
    )

    return {
      ok: true,
      message: nextStatus
        ? 'Team member activated.'
        : 'Team member deactivated.',
      memberId,
    }
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error
          ? error.message
          : 'Unable to update team member status.',
    }
  }
}