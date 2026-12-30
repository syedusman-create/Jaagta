import { cache } from 'react'
import { redirect } from 'next/navigation'

import { createClient } from '@/lib/backend/server'
import type { Member, Practice, Professional } from '@/lib/types'

/** The signed-in person and their clinic. Everything they may do is decided by the database; this is for what to show. */
export const session = cache(async () => {
  const backend = await createClient()
  const { data: { user } } = await backend.auth.getUser()
  if (!user) redirect('/login')

  const { data: me, error } = await backend.from('members').select('*').eq('id', user.id).maybeSingle()
  if (error) throw new Error(error.message)
  if (!me || !me.is_active) redirect('/welcome')

  const [practice, professionals] = await Promise.all([
    backend.from('practices').select('*').eq('id', me.practice_id).maybeSingle(),
    backend.from('professionals').select('*').order('created_at').order('id'),
  ])
  const failed = practice.error ?? professionals.error
  if (failed) throw new Error(failed.message)
  if (!practice.data) redirect('/welcome')

  const all = professionals.data as Professional[]
  const mine = all.find((one) => one.member_id === me.id) ?? null
  const active = all.filter((one) => one.is_active)
  return {
    backend,
    me: me as Member,
    practice: practice.data as Practice,
    professionals: all,
    mine,
    /** Whose diary this person may arrange */
    arranges: me.role === 'professional' ? active.filter((one) => one.id === mine?.id) : active,
    isOwner: me.role === 'owner',
    readsNotes: me.role !== 'reception',
  }
})

/** For a list, or an error page. Never treats a failed query as an empty list. */
export function rows<T>(result: { data: unknown; error: { message: string } | null }): T[] {
  if (result.error) throw new Error(result.error.message)
  return (result.data ?? []) as T[]
}
