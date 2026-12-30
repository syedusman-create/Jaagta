'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { deleteUnit } from '@/app/dashboard/inventory/actions'
import { Button } from '@/components/ui/button'

export function DeleteHome({ unitId }: { unitId: string }) {
  const router = useRouter()
  const [pending, begin] = useTransition()
  const [message, setMessage] = useState('')
  return (
    <details className="rounded-xl border bg-card p-5 text-sm">
      <summary className="cursor-pointer font-medium">Delete this home</summary>
      <p className="mt-3 max-w-xl leading-6 text-muted-foreground">For a home added by mistake. Its listing and photos go too, and this can’t be undone. For a home that is sold or no longer on offer, change its status instead.</p>
      <Button type="button" variant="destructive" size="lg" className="mt-3" disabled={pending} onClick={() => begin(async () => {
        const result = await deleteUnit(unitId).catch(() => ({ ok: false, message: 'That did not work. Please try again.' }))
        if (result.ok) router.replace('/dashboard/inventory')
        else setMessage(result.message)
      })}>{pending ? 'Deleting…' : 'Delete for good'}</Button>
      {message ? <p role="alert" className="mt-3 font-medium text-destructive">{message}</p> : null}
    </details>
  )
}
