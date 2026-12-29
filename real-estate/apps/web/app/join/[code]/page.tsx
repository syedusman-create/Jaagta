import { InviteNote } from '@/components/auth/invite-note'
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
        <InviteNote title="This invite no longer works">It was already used or is more than 7 days old. Ask your manager for a new link.</InviteNote>
      )}
    </LoginShell>
  )
}
