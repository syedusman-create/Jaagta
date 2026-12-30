'use client'

import Link from 'next/link'
import { useState } from 'react'

import { Field, FormError, SubmitButton } from '@/components/auth/fields'
import { authErrorMessage, createClient } from '@/lib/backend/client'

export function ForgotForm() {
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const email = String(new FormData(event.currentTarget).get('email') ?? '').trim()
    setPending(true)
    setError(null)
    const { error: failure } = await createClient().auth.requestPasswordReset({ email, redirectTo: `${window.location.origin}/login/reset` })
    setPending(false)
    if (failure) setError(authErrorMessage(failure))
    else setSentTo(email)
  }

  return (
    <div>
      <h1 className="text-3xl font-semibold tracking-[-0.035em] text-brand-navy">{sentTo ? 'Check your email' : 'Forgot your password?'}</h1>
      {sentTo ? (
        // Never says whether the address has an account
        <div role="status" className="mt-3 space-y-3 text-sm leading-6 text-brand-navy/60">
          <p>
            If <span className="font-semibold break-all text-brand-navy">{sentTo}</span> has an account, a link to choose a new password is on its way. It works once, for an hour.
          </p>
          <p>Nothing after a few minutes? Look in your spam folder, and check that this is the email you sign in with.</p>
          <button type="button" onClick={() => setSentTo(null)} className="font-semibold text-brand-gold-dark hover:text-brand-navy">
            Try again
          </button>
        </div>
      ) : (
        <>
          <p className="mt-3 text-sm leading-6 text-brand-navy/60">Enter the email you sign in with. We’ll send you a link to choose a new one.</p>
          <form onSubmit={submit} className="mt-8 space-y-5">
            <Field label="Email" name="email" type="email" autoComplete="email" />
            <FormError>{error}</FormError>
            <SubmitButton pending={pending}>Send the link</SubmitButton>
          </form>
        </>
      )}
      <p className="mt-8 border-t border-brand-navy/10 pt-6 text-center text-sm">
        <Link href="/login" className="font-semibold text-brand-gold-dark hover:text-brand-navy">
          Back to sign in
        </Link>
      </p>
    </div>
  )
}
