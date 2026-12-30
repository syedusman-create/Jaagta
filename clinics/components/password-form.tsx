'use client'

import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { authErrorMessage, createClient } from '@/lib/backend/client'

export function PasswordForm() {
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null)
  const [pending, setPending] = useState(false)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    setPending(true)
    setResult(null)
    const { auth } = createClient()
    // The first use of the client checks the session. If the change overtakes that check,
    // its answer comes back for the old session and signs this person out too.
    await auth.getSession()
    const { error } = await auth.changePassword({
      currentPassword: String(data.get('current_password')),
      newPassword: String(data.get('new_password')),
      revokeOtherSessions: true,
    })
    setPending(false)
    if (error) {
      setResult({ ok: false, message: error.code === 'INVALID_PASSWORD' ? 'Your current password is not right.' : authErrorMessage(error) })
      return
    }
    form.reset()
    setResult({ ok: true, message: 'Your password is changed. Other devices are signed out.' })
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block space-y-2">
        <span className="text-sm font-medium">Current password</span>
        <Input name="current_password" type="password" autoComplete="current-password" required />
      </label>
      <label className="block space-y-2">
        <span className="text-sm font-medium">New password, at least 8 characters</span>
        <Input name="new_password" type="password" autoComplete="new-password" required minLength={8} maxLength={128} />
      </label>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? 'Saving…' : 'Change password'}
      </Button>
      {result ? (
        <p role="status" className={result.ok ? 'text-sm text-muted-foreground' : 'text-sm text-destructive'}>
          {result.message}
        </p>
      ) : null}
    </form>
  )
}
