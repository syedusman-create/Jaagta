'use client'

import { useActionState } from 'react'

import { ActionForm } from '@/components/ui/action-form'
import { Button } from '@/components/ui/button'
import { start, type Result } from '@/lib/result'

/** A form that keeps what was typed and says whether it was saved. */
export function SaveForm({ action, submit, variant, className, children, confirm: question }: {
  action: (previous: Result, form: FormData) => Promise<Result>
  submit: string
  variant?: 'default' | 'outline' | 'destructive'
  className?: string
  children?: React.ReactNode
  /** Shown first, for what can't be taken back */
  confirm?: string
}) {
  const [state, send, pending] = useActionState(
    (previous: Result, form: FormData) => action(previous, form).catch(() => ({ ok: false, message: 'We could not reach the server. Check your internet and try again.' })),
    start,
  )
  const button = (
    <Button type="submit" size="lg" variant={variant} disabled={pending} className="h-10 px-4">
      {pending ? 'One moment…' : submit}
    </Button>
  )
  return (
    <ActionForm action={send} className={className ?? 'space-y-4'}>
      {children}
      {question ? (
        <details className="group">
          <summary className="inline-flex h-10 cursor-pointer list-none items-center rounded-lg border bg-background px-4 text-sm font-medium hover:bg-muted [&::-webkit-details-marker]:hidden">{submit}</summary>
          <div className="mt-3 space-y-3 rounded-lg bg-muted p-3">
            <p className="text-sm leading-6">{question}</p>
            {button}
          </div>
        </details>
      ) : (
        button
      )}
      <p role="status" className={state.message ? (state.ok ? 'text-sm text-muted-foreground' : 'text-sm text-destructive') : 'sr-only'}>
        {state.message}
      </p>
    </ActionForm>
  )
}
