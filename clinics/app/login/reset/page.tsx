import { LoginShell } from '@/components/auth/login-shell'
import { ResetForm } from '@/components/auth/reset-form'

// The address holds the one-time token from the email
export const metadata = { title: 'New password', referrer: 'no-referrer', robots: 'noindex' }

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token } = await searchParams
  return (
    <LoginShell>
      <ResetForm token={typeof token === 'string' ? token : ''} />
    </LoginShell>
  )
}
