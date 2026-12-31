import { redirect } from 'next/navigation'

import { LoginForm } from '@/components/auth/login-form'
import { LoginShell } from '@/components/auth/login-shell'
import { createClient } from '@/lib/backend/server'

export default async function LoginPage() {
  // "Sign in" on jaagta.in opens this page for everyone, also for someone who still is
  const { data: { user } } = await (await createClient()).auth.getUser()
  if (user) redirect('/dashboard')

  return (
    <LoginShell>
      <LoginForm />
    </LoginShell>
  )
}
