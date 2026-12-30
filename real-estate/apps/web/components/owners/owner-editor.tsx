'use client'

import { useActionState } from 'react'

import { saveOwner } from '@/app/dashboard/owners/actions'
import { ActionForm } from '@/components/ui/action-form'
import { Button } from '@/components/ui/button'

export function OwnerEditor({ id, status, notes }: { id: string; status: string; notes: string }) {
  const [state, action, pending] = useActionState(saveOwner.bind(null, id), { ok: false, message: '' })
  const field = 'mt-1.5 block w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring'
  return (
    <ActionForm action={action} className="mt-5 grid items-end gap-4 border-t pt-4 sm:grid-cols-[12rem_1fr_auto]">
      <label className="block text-sm font-medium">Where it stands<select name="status" defaultValue={status} className={`${field} h-10`}><option value="new">New</option><option value="talking">Talking</option><option value="listed">Home listed</option><option value="closed">Closed</option></select></label>
      <label className="block text-sm font-medium">Your notes<input name="notes" maxLength={2000} defaultValue={notes} className={`${field} h-10`} /></label>
      <Button type="submit" size="lg" className="h-10 px-4" disabled={pending}>{pending ? 'Saving…' : 'Save'}</Button>
      {state.message ? <p role="status" className={`text-sm font-medium sm:col-span-3 ${state.ok ? '' : 'text-destructive'}`}>{state.message}</p> : null}
    </ActionForm>
  )
}
