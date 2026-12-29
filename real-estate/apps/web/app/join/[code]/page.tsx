import Link from 'next/link'

import { JoinForm } from '@/components/auth/join-form'
import { LoginShell } from '@/components/auth/login-shell'
import { createClient } from '@/lib/backend/server'

export const metadata = { referrer: 'no-referrer', robots: 'noindex' }

export default async function JoinPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  const backend = await createClient()
  const [{ data: invite, error }, { data: { user } }] = await Promise.all([
    backend.rpc('invite_details', { p_code: code }).maybeSingle<{ agency_name: string; full_name: string; email: string | null }>(),
    backend.auth.getUser(),
  ])

  if (error) throw new Error(error.message)

  return (
    <LoginShell>
      {invite ? (
        <JoinForm
          signedIn={Boolean(user)}
          invite={{ code, agencyName: invite.agency_name, fullName: invite.full_name, email: invite.email ?? '' }}
        />
      ) : (
        <div>
          <h1 className="text-3xl font-semibold tracking-[-0.035em] text-brand-navy">This invite no longer works</h1>
          <p className="mt-3 text-sm leading-6 text-brand-navy/60">
            It was already used or is more than 7 days old. Ask your manager for a new link.
          </p>
          <Link href="/login" className="mt-6 inline-block text-sm font-semibold text-brand-gold-dark hover:text-brand-navy">
            Go to sign in
          </Link>
        </div>
      )}
    </LoginShell>
  )
}
