'use client'

import { Button } from '@/components/ui/button'

export default function DashboardError({ reset }: { reset: () => void }) {
  return (
    <div role="alert" className="max-w-md space-y-4 rounded-xl border bg-card p-6">
      <h1 className="text-xl font-semibold">This page could not be loaded</h1>
      <p className="text-sm text-muted-foreground">Nothing you saved is lost. Check your connection and try again.</p>
      <Button size="lg" onClick={reset}>
        Try again
      </Button>
    </div>
  )
}
