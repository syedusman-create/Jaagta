'use client'

import Link from 'next/link'
import { useState } from 'react'

import { Input } from '@/components/ui/input'
import { authErrorMessage, createClient } from '@/lib/backend/client'

type JoinFormProps = {
  /** The person already has an account and only needs an agency. */
  signedIn: boolean
  /** Starting an agency, with an invite from Jaagta */
  start?: { code: string; agencyName: string }
  /** Joining someone's team */
  invite?: { code: string; agencyName: string; fullName: string; email: string }
}

const inputClass =
  'h-11 border-brand-navy/15 bg-white text-brand-navy placeholder:text-brand-navy/35 focus-visible:border-brand-gold focus-visible:ring-brand-gold/20'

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
      ? await backend.rpc('accept_invite', { p_code: invite.code })
      : await backend.rpc('create_agency', {
          p_code: start?.code ?? '',
          p_agency_name: text('agency_name'),
          p_full_name: fullName,
          p_phone: text('phone'),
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
        {invite ? `Join ${invite.agencyName}` : 'Create your agency'}
      </h1>

      <p className="mt-3 text-sm leading-6 text-brand-navy/60">
        {invite
          ? `Hi ${invite.fullName}. ${signedIn ? 'Press the button to join the team.' : 'Choose a password to join the team.'}`
          : 'Working alone? Use your own name as the agency name.'}
      </p>

      <form onSubmit={submit} className="mt-8 space-y-5">
        {!invite && (
          <>
            <Field label="Agency name" name="agency_name" autoComplete="organization" defaultValue={start?.agencyName} />
            <Field label="Your name" name="full_name" autoComplete="name" />
            <Field label="Phone (optional)" name="phone" type="tel" autoComplete="tel" required={false} />
          </>
        )}

        {!signedIn && (
          <>
            <Field label="Email" name="email" type="email" autoComplete="email" defaultValue={invite?.email} />
            <Field label="Password" name="password" type="password" autoComplete="new-password" minLength={8} hint="At least 8 characters" />
          </>
        )}

        {error && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm leading-6 text-red-700">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-11 w-full items-center justify-center rounded-md bg-action px-5 text-sm font-semibold text-brand-ivory shadow-sm transition-all hover:bg-action-hover hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? 'One moment…' : invite ? 'Join the team' : 'Create agency'}
        </button>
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

function Field({ label, hint, ...input }: { label: string; hint?: string } & React.ComponentProps<'input'>) {
  return (
    <div className="space-y-2">
      <label htmlFor={input.name} className="text-sm font-semibold text-brand-navy">
        {label}
      </label>
      <Input id={input.name} required className={inputClass} {...input} />
      {hint && <p className="text-xs text-brand-navy/50">{hint}</p>}
    </div>
  )
}
