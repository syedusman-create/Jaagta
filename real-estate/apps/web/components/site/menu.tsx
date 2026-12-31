'use client'

import { Menu, X } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'

/** The website's pages on a phone or tablet. On a computer they stand in the bar itself. */
export function SiteMenu({ links }: { links: [string, string][] }) {
  const [open, setOpen] = useState(false)
  const Icon = open ? X : Menu
  return (
    <div className="lg:hidden" onKeyDown={(event) => { if (event.key === 'Escape') setOpen(false) }}>
      <button type="button" aria-expanded={open} aria-controls="site-menu" onClick={() => setOpen(!open)} className="-mr-2 flex h-11 items-center gap-2 px-2"><Icon className="size-6" aria-hidden="true" />Menu</button>
      {open ? (
        <ul id="site-menu" className="absolute inset-x-0 top-full max-h-[calc(100dvh-9rem)] overflow-y-auto border-b border-brand-navy/10 bg-brand-cream px-5 py-2 text-lg shadow-xl sm:px-8">
          {links.map(([label, href]) => <li key={href} className="border-b border-brand-navy/10 last:border-0"><Link href={href} onClick={() => setOpen(false)} className="flex h-13 items-center">{label}</Link></li>)}
        </ul>
      ) : null}
    </div>
  )
}
