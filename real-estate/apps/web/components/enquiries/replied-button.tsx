'use client'

import { useState, useTransition } from 'react'

import { markReplied } from '@/app/dashboard/enquiries/actions'
import { Button } from '@/components/ui/button'

export function RepliedButton({ leadId }: { leadId: string }) {
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="h-10 px-4"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setError((await markReplied(leadId)).error)
          })
        }
      >
        {pending ? 'Saving…' : 'I have replied'}
      </Button>
      {error ? (
        <p role="alert" className="w-full text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </>
  )
}
