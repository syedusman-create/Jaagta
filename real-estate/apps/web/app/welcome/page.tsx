import { redirect } from 'next/navigation'

import { InviteNote } from '@/components/auth/invite-note'
import { LoginShell } from '@/components/auth/login-shell'
import { createClient } from '@/lib/backend/server'

// Signed in, but not part of an agency yet.
export default async function WelcomePage() {
  const backend = await createClient()
  const { data: { user } } = await backend.auth.getUser()

  if (!user) redirect('/login')

  const { data: profile, error } = await backend.from('users').select('id').eq('id', user.id).maybeSingle()
  if (error) throw new Error(error.message)

  if (profile) redirect('/dashboard')

  return (
    <LoginShell>
      <InviteNote title="One more step">You are signed in, but not part of an agency yet. Open the invite link that Jaagta or your manager sent you.</InviteNote>
    </LoginShell>
  )
}
