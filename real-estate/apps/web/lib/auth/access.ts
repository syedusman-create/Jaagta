import { cache } from 'react'
import { redirect } from 'next/navigation'

import { hasPermission, type CrmPermission } from '@/lib/auth/permissions'
import { normalizeCrmRole } from '@/lib/auth/roles'
import { createClient } from '@/lib/backend/server'

const currentRole = cache(async () => {
  const backend = await createClient()
  const { data } = await backend.auth.getUser()
  if (!data.user) return null
  const { data: profile, error } = await backend.from('users').select('role, is_active').eq('id', data.user.id).maybeSingle()
  if (error) throw new Error(error.message)
  return profile?.is_active ? normalizeCrmRole(profile.role) : null
})

/** For showing or hiding a control. The database is what actually refuses a change. */
export async function can(permission: CrmPermission) {
  return hasPermission(await currentRole(), permission)
}

/** For pages a person has no use for: takes them to the overview. */
export async function requirePermission(permission: CrmPermission) {
  if (!(await can(permission))) redirect('/dashboard')
}
