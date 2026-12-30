'use client'

import { useTransition } from 'react'

import { markSeen } from '@/app/dashboard/actions'
import { Button } from '@/components/ui/button'

export function SeenButton({ id, about }: { id: string; about: string }) {
  const [pending, start] = useTransition()
  return (
    <Button variant="outline" disabled={pending} aria-label={`Seen: ${about}`} onClick={() => start(() => markSeen(id))}>
      Seen
    </Button>
  )
}
