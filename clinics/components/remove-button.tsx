'use client'

import { X } from 'lucide-react'
import { useState, useTransition } from 'react'

import { Button } from '@/components/ui/button'

export function RemoveButton({ action, label }: { action: () => Promise<void>; label: string }) {
  const [pending, start] = useTransition()
  const [failed, setFailed] = useState(false)
  return (
    <span className="inline-flex items-center gap-2">
      {failed ? <span role="alert" className="text-xs text-destructive">Not removed</span> : null}
      <Button variant="ghost" size="icon-lg" disabled={pending} aria-label={label} onClick={() => start(() => action().catch(() => setFailed(true)))}><X /></Button>
    </span>
  )
}
