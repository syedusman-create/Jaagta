'use client'

import { useTransition } from 'react'

import { markAllSeen, markSeen } from '@/app/dashboard/actions'
import { Button } from '@/components/ui/button'

export function SeenButton({ id, about }: { id: string; about: string }) {
  const [pending, start] = useTransition()
  return (
    <Button variant="outline" disabled={pending} aria-label={`Seen: ${about}`} onClick={() => start(() => markSeen(id))}>
      Seen
    </Button>
  )
}

export function SeenAllButton({ ids }: { ids: string[] }) {
  const [pending, start] = useTransition()
  return (
    <button type="button" disabled={pending} onClick={() => start(() => markAllSeen(ids))} className="cursor-pointer text-sm font-semibold text-brand-gold-dark hover:underline disabled:opacity-50">
      {pending ? 'One moment…' : 'All seen'}
    </button>
  )
}
