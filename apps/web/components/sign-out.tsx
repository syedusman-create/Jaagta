'use client'

import { useTransition } from 'react'

import { Button } from '@/components/ui/button'
import { createClient } from '@/lib/backend/client'

export function SignOut() {
  const [pending, start] = useTransition()
  return (
    <Button variant="outline" className="h-10 px-4" disabled={pending} onClick={() => start(async () => {
      await createClient().auth.signOut()
      // A full page load, so nothing of this person's stays in memory
      window.location.assign('/login')
    })}>
      {pending ? 'Signing out…' : 'Sign out'}
    </Button>
  )
}
