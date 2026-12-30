import { redirect } from 'next/navigation'

import { InviteForm } from '@/components/team/invite-form'
import { Labelled, Section } from '@/components/ui/fields'
import { SaveForm } from '@/components/ui/save-form'
import { rows, session } from '@/lib/session'
import { shortDay } from '@/lib/time'
import { ROLE, type Member, type Role } from '@/lib/types'

import { cancelTeamInvite, saveMember } from '../actions'

export default async function TeamPage() {
  const { backend, isOwner, practice, me } = await session()
  if (!isOwner) redirect('/dashboard/settings/hours')
  const [membersResult, invitesResult] = await Promise.all([
    backend.from('members').select('*').order('created_at'),
    backend.from('team_invites').select('id, full_name, role, expires_at').is('used_at', null).gt('expires_at', new Date().toISOString()).order('created_at'),
  ])
  const members = rows<Member>(membersResult)
  const invites = rows<{ id: string; full_name: string; role: Role; expires_at: string }>(invitesResult)

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <Section title="Who can sign in">
        <ul className="divide-y">
          {members.map((member) => (
            <li key={member.id} className="px-4 py-3.5 text-sm sm:px-5">
              <p className="font-semibold">{member.full_name}{member.id === me.id ? ' (you)' : ''}</p>
              <p className="break-all text-muted-foreground">{member.email}. {member.is_active ? ROLE[member.role] : 'Can’t sign in'}</p>
              {member.id === me.id ? null : (
                <details className="mt-2">
                  <summary className="cursor-pointer font-semibold text-brand-gold-dark">Change</summary>
                  <div className="mt-3">
                    <SaveForm action={saveMember.bind(null, member.id)} submit="Save" variant="outline">
                      <Labelled label="Role"><select name="role" defaultValue={member.role}>{Object.entries(ROLE).map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select></Labelled>
                      <label className="flex items-center gap-3"><input type="checkbox" name="is_active" defaultChecked={member.is_active} />Can sign in</label>
                    </SaveForm>
                  </div>
                </details>
              )}
            </li>
          ))}
          {invites.map((invite) => (
            <li key={invite.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-sm sm:px-5">
              <span><span className="font-semibold">{invite.full_name}</span><span className="block text-muted-foreground">Invited as {ROLE[invite.role].toLowerCase()}, until {shortDay(invite.expires_at)}</span></span>
              <SaveForm action={cancelTeamInvite.bind(null, invite.id)} submit="Cancel invite" variant="outline" className="" />
            </li>
          ))}
        </ul>
      </Section>
      <Section title="Invite someone" about="They choose their own password."><div className="p-4 sm:p-5"><InviteForm clinic={practice.name} /></div></Section>
    </div>
  )
}
