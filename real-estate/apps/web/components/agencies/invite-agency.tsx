'use client'

import { useActionState, useState, useTransition } from 'react'

import { cancelInvite, inviteAgency, type AgencyInviteState } from '@/app/dashboard/agencies/actions'
import { InviteLink } from '@/components/team/invite-link'
import { ActionForm } from '@/components/ui/action-form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export function InviteAgency() {
  const [state, action, pending] = useActionState<AgencyInviteState, FormData>(inviteAgency, { ok: false, message: '' })

  return (
    <section className="rounded-lg border bg-card p-5">
      <h2 className="font-semibold">Invite an agency</h2>
      <ActionForm action={action} className="mt-4 flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 basis-60 space-y-2">
          <label htmlFor="agency_name" className="text-sm font-medium">
            Agency name
          </label>
          <Input id="agency_name" name="agency_name" required maxLength={120} />
        </div>
        <Button type="submit" disabled={pending}>
          {pending ? 'One moment…' : 'Create invite link'}
        </Button>
      </ActionForm>
      <div role="status" className={state.message ? 'mt-4 text-sm' : undefined}>
        <span className={state.ok ? undefined : 'text-destructive'}>{state.message}</span>
        {state.path ? <InviteLink key={state.path} path={state.path} intro="Set up your agency on Jaagta" /> : null}
      </div>
    </section>
  )
}

export function CancelInvite({ id, name, path }: { id: string; name: string; path: string | null }) {
  const [pending, start] = useTransition()
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')

  return (
    <div className="flex flex-wrap items-center gap-2">
      {path ? (
        <Button
          type="button"
          variant="outline"
          aria-label={`Copy the link for ${name}`}
          onClick={async () => {
            await navigator.clipboard.writeText(`${window.location.origin}${path}`)
            setCopied(true)
          }}
        >
          {copied ? 'Copied' : 'Copy link'}
        </Button>
      ) : null}
      <Button
        type="button"
        variant="outline"
        disabled={pending}
        aria-label={`Cancel the invite for ${name}`}
        onClick={() =>
          start(async () => {
            const result = await cancelInvite(id).catch(() => ({ ok: false, message: 'That did not work. Please try again.' }))
            setError(result.message)
          })
        }
      >
        {path ? 'Cancel invite' : 'Remove'}
      </Button>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
    </div>
  )
}
