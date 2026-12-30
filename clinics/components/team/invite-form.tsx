'use client'

import { useActionState } from 'react'

import { inviteMember, type InviteResult } from '@/app/dashboard/settings/actions'
import { InviteLink } from '@/components/team/invite-link'
import { ActionForm } from '@/components/ui/action-form'
import { Button } from '@/components/ui/button'
import { Labelled } from '@/components/ui/fields'
import { Input } from '@/components/ui/input'

export function InviteForm({ clinic }: { clinic: string }) {
  const [state, action, pending] = useActionState<InviteResult, FormData>(inviteMember, { ok: false, message: '' })
  return (
    <>
      <ActionForm action={action} className="space-y-4">
        <Labelled label="Name"><Input name="full_name" required maxLength={120} autoComplete="off" /></Labelled>
        <Labelled label="Role">
          <select name="role" defaultValue="professional">
            <option value="professional">Professional: their own patients and diary</option>
            <option value="reception">Reception: everyone’s diary, no visit notes</option>
            <option value="owner">Owner: everything</option>
          </select>
        </Labelled>
        <Button type="submit" className="h-10 px-4" disabled={pending}>{pending ? 'One moment…' : 'Create invite link'}</Button>
      </ActionForm>
      <div role="status" className={state.message ? 'mt-4 text-sm' : undefined}>
        <span className={state.ok ? undefined : 'text-destructive'}>{state.message}</span>
        {state.path ? <InviteLink key={state.path} path={state.path} intro={`Join ${clinic} on Jaagta`} /> : null}
      </div>
    </>
  )
}
