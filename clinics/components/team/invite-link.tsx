'use client'

import { useState } from 'react'

import { Button, buttonVariants } from '@/components/ui/button'

export function InviteLink({ path, intro = 'Join our team on Jaagta' }: { path: string; intro?: string }) {
  const [copied, setCopied] = useState(false)
  const link = `${window.location.origin}${path}`
  const message = `${intro}: ${link}`

  return (
    <div className="mt-3 space-y-3">
      <p className="break-all rounded-md bg-muted px-3 py-2 font-mono text-xs">{link}</p>

      <div className="flex flex-wrap gap-2">
        <a
          href={`https://wa.me/?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noreferrer"
          className={buttonVariants()}
        >
          Send on WhatsApp
        </a>

        <Button
          type="button"
          variant="outline"
          onClick={async () => {
            await navigator.clipboard.writeText(link)
            setCopied(true)
          }}
        >
          {copied ? 'Copied' : 'Copy link'}
        </Button>
      </div>
    </div>
  )
}
