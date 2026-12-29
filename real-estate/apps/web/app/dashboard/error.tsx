'use client'

import { useRouter } from 'next/navigation'
import { startTransition } from 'react'

import { Button } from '@/components/ui/button'

export default function DashboardError({ reset }: { reset: () => void }) {
  const router = useRouter()
  // reset() alone shows the same failed page again; refresh() asks the server once more
  const retry = () =>
    startTransition(() => {
      router.refresh()
      reset()
    })

  return (
    <div role="alert" className="max-w-md space-y-4 rounded-xl border bg-card p-6">
      <h1 className="text-xl font-semibold">This page could not be loaded</h1>
      <p className="text-sm text-muted-foreground">Nothing you saved is lost. Please try again in a moment.</p>
      <Button size="lg" onClick={retry}>
        Try again
      </Button>
    </div>
  )
}
