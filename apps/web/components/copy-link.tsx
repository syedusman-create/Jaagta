'use client'

import { useState } from 'react'

import { Button, buttonVariants } from '@/components/ui/button'
import { whatsapp } from '@/lib/types'

export function CopyLink({ path, phone, message }: { path: string; phone?: string; message?: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="flex flex-wrap gap-2">
      {phone ? (
        <button type="button" className={buttonVariants({ className: 'h-10 px-4' })} onClick={() => window.open(whatsapp(phone, `${message ?? ''} ${window.location.origin}${path}`.trim()), '_blank', 'noreferrer')}>
          Send on WhatsApp
        </button>
      ) : null}
      <Button
        variant="outline"
        className="h-10 px-4"
        onClick={async () => {
          await navigator.clipboard.writeText(`${window.location.origin}${path}`)
          setCopied(true)
        }}
      >
        {copied ? 'Copied' : 'Copy link'}
      </Button>
      <a href={path} target="_blank" rel="noreferrer" className={buttonVariants({ variant: 'outline', className: 'h-10 px-4' })}>Open</a>
    </div>
  )
}
