'use client'

import { useActionState, type ReactNode } from 'react'

import type { SettingsState } from '@/app/dashboard/settings/actions'
import { ActionForm } from '@/components/ui/action-form'
import { Button } from '@/components/ui/button'

export function SettingsForm({ action, children }: { action: (state: SettingsState, form: FormData) => Promise<SettingsState>; children: ReactNode }) {
  const [state, submit, pending] = useActionState(action, { ok: true, message: '' })
  return (
    <ActionForm action={submit} className="space-y-4">
      {children}
      <div className="flex items-center gap-3">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? 'Saving…' : 'Save'}
        </Button>
        {state.message ? (
          <p role="status" className={state.ok ? 'text-sm text-muted-foreground' : 'text-sm text-destructive'}>
            {state.message}
          </p>
        ) : null}
      </div>
    </ActionForm>
  )
}
