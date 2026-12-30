'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

import { Field, FormError, SubmitButton } from '@/components/auth/fields'
import { authErrorMessage, createClient } from '@/lib/backend/client'

const linkClass = 'font-semibold text-brand-gold-dark hover:text-brand-navy'

export function ResetForm({ token }: { token: string }) {
  const [state, setState] = useState<'form' | 'done' | 'expired'>(token ? 'form' : 'expired')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  // Keep the token out of the address bar and the browser's history
  useEffect(() => window.history.replaceState(null, '', '/login/reset'), [])

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const newPassword = String(new FormData(event.currentTarget).get('password') ?? '')
    setPending(true)
    setError(null)
    const { error: failure } = await createClient().auth.resetPassword({ token, newPassword })
    setPending(false)
    if (!failure) setState('done')
    else if (failure.code === 'INVALID_TOKEN' || failure.code === 'TOKEN_EXPIRED') setState('expired')
    else setError(authErrorMessage(failure))
  }

  const heading = { form: 'Choose a new password', done: 'Your password is changed', expired: 'This link no longer works' }[state]

  return (
    <div>
      <h1 className="text-3xl font-semibold tracking-[-0.035em] text-brand-navy">{heading}</h1>
      {state === 'form' ? (
        <form onSubmit={submit} className="mt-8 space-y-5">
          <Field label="New password" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128} hint="At least 8 characters" />
          <FormError>{error}</FormError>
          <SubmitButton pending={pending}>Save the new password</SubmitButton>
        </form>
      ) : state === 'done' ? (
        <p role="status" className="mt-3 text-sm leading-6 text-brand-navy/60">
          You can now <Link href="/login" className={linkClass}>sign in</Link> with it.
        </p>
      ) : (
        <p role="status" className="mt-3 text-sm leading-6 text-brand-navy/60">
          It was already used or is more than an hour old. <Link href="/login/forgot" className={linkClass}>Get a new link</Link>.
        </p>
      )}
    </div>
  )
}
