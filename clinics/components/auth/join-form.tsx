'use client'

import Link from 'next/link'
import { useState } from 'react'

import { Field, FormError, SubmitButton } from '@/components/auth/fields'
import { authErrorMessage, createClient } from '@/lib/backend/client'

type JoinFormProps = {
  /** The person already has an account and only needs a clinic. */
  signedIn: boolean
  /** Starting a clinic, with an invite from Jaagta */
  start?: { code: string; clinicName: string }
  /** Joining someone's team */
  invite?: { code: string; clinicName: string; fullName: string }
}

export function JoinForm({ signedIn: initiallySignedIn, start, invite }: JoinFormProps) {
  const [signedIn, setSignedIn] = useState(initiallySignedIn)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const text = (name: string) => String(form.get(name) ?? '').trim()
    const fullName = invite?.fullName ?? text('full_name')

    setPending(true)
    setError(null)
    const backend = createClient()

    if (!signedIn) {
      const { error: signUpError } = await backend.auth.signUp.email({
        email: text('email'),
        password: String(form.get('password') ?? ''),
        name: fullName,
      })

      if (signUpError) {
        setError(authErrorMessage(signUpError))
        setPending(false)
        return
      }

      // If the next step fails, trying again must not sign up twice.
      setSignedIn(true)
    }

    const { error: joinError } = invite
      ? await backend.rpc('accept_team_invite', { p_code: invite.code })
      : await backend.rpc('create_practice', {
          p_code: start?.code ?? '',
          p_name: text('clinic_name'),
          p_full_name: fullName,
          p_phone: text('phone'),
          p_treats_patients: form.get('treats') === 'on',
        })

    if (joinError) {
      setError(joinError.message)
      setPending(false)
      return
    }

    // A full page load, so the server sees the new session
    window.location.assign('/dashboard')
  }

  return (
    <div>
      <h1 className="text-3xl font-semibold tracking-[-0.035em] text-brand-navy">
        {invite ? `Join ${invite.clinicName}` : 'Set up your clinic'}
      </h1>

      <p className="mt-3 text-sm leading-6 text-brand-navy/60">
        {invite
          ? `Hi ${invite.fullName}. ${signedIn ? 'Press the button to join the team.' : 'Choose a password to join the team.'}`
          : 'Working alone or visiting patients at home? Use your own name.'}
      </p>

      <form onSubmit={submit} className="mt-8 space-y-5">
        {!invite && (
          <>
            <Field label="Clinic name" name="clinic_name" autoComplete="organization" defaultValue={start?.clinicName} />
            <Field label="Your name" name="full_name" autoComplete="name" />
            <Field label="Phone (optional)" name="phone" type="tel" autoComplete="tel" required={false} />
            <label className="flex items-start gap-3 text-sm leading-5 text-brand-navy">
              <input type="checkbox" name="treats" defaultChecked className="mt-0.5" />
              I see patients myself
            </label>
          </>
        )}

        {!signedIn && (
          <>
            <Field label="Email" name="email" type="email" autoComplete="email" />
            <Field label="Password" name="password" type="password" autoComplete="new-password" minLength={8} hint="At least 8 characters" />
          </>
        )}

        <FormError>{error}</FormError>
        <SubmitButton pending={pending}>{invite ? 'Join the team' : 'Create clinic'}</SubmitButton>
      </form>

      {!signedIn && (
        <p className="mt-8 border-t border-brand-navy/10 pt-6 text-center text-sm text-brand-navy/60">
          Already have an account?{' '}
          <Link href="/login" className="font-semibold text-brand-gold-dark hover:text-brand-navy">
            Sign in
          </Link>
        </p>
      )}
    </div>
  )
}
