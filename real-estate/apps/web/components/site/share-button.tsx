'use client'

import { Share2 } from 'lucide-react'
import { useState } from 'react'

export function ShareButton({ title }: { title: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      onClick={async () => {
        const url = window.location.href
        if (navigator.share) await navigator.share({ title, url }).catch(() => {})
        else await navigator.clipboard.writeText(url).then(() => setCopied(true), () => {})
      }}
      className="inline-flex h-11 items-center gap-2 rounded-lg border border-brand-navy/20 bg-white px-4 text-sm font-semibold hover:border-brand-navy/50"
    >
      <Share2 className="size-4" aria-hidden="true" />{copied ? 'Link copied' : 'Share'}
    </button>
  )
}
