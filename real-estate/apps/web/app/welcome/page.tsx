import { redirect } from 'next/navigation'

import { JoinForm } from '@/components/auth/join-form'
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
      <JoinForm signedIn />
    </LoginShell>
  )
}
