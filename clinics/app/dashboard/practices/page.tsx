import { redirect } from 'next/navigation'

import { CancelInvite, InvitePractice } from '@/components/invite-practice'
import { createClient } from '@/lib/backend/server'

const day = (value: string) => new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })

export default async function PracticesPage() {
  const backend = await createClient()
  const { data: allowed, error: accessError } = await backend.rpc('is_platform_admin')
  if (accessError) throw new Error(accessError.message)
  if (!allowed) redirect('/dashboard')

  const { data, error } = await backend.from('practice_invites').select('id, code, practice_name, created_at, expires_at, used_at').order('created_at', { ascending: false }).limit(200)
  if (error) throw new Error(error.message)
  const now = new Date().toISOString()

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Clinics</h1>
        <p className="mt-1 text-sm text-muted-foreground">Only a clinic you invite can start using Jaagta. You can’t see their patients or visits.</p>
      </div>
      <InvitePractice />
      <section className="rounded-lg border bg-card">
        <h2 className="border-b px-5 py-4 font-semibold">Invites</h2>
        {data.length ? (
          <ul className="divide-y">
            {data.map((invite) => {
              const open = !invite.used_at && new Date(invite.expires_at).toISOString() > now
              return (
                <li key={invite.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                  <div className="min-w-0">
                    <p className="font-medium break-words">{invite.practice_name}</p>
                    <p className="text-sm text-muted-foreground">
                      {invite.used_at ? `Joined on ${day(invite.used_at)}` : open ? `Not used yet. Works until ${day(invite.expires_at)}` : `Expired on ${day(invite.expires_at)}`}
                    </p>
                  </div>
                  {invite.used_at ? null : <CancelInvite id={invite.id} name={invite.practice_name} path={open ? `/start/${invite.code}` : null} />}
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="px-5 py-6 text-sm text-muted-foreground">No invites yet.</p>
        )}
      </section>
    </div>
  )
}
