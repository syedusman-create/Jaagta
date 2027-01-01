'use client'

import { SlidersHorizontal } from 'lucide-react'
import { useState, type ReactNode } from 'react'

/** On a phone the filters stay behind a button, so the list itself is on the first screen. */
export function MoreFilters({ active, children, className }: { active: number; children: ReactNode; className: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="inline-flex h-11 items-center justify-center gap-2 rounded-md border bg-background px-4 text-sm font-semibold md:hidden"
      >
        <SlidersHorizontal className="size-4" aria-hidden="true" />
        {open ? 'Hide filters' : 'Filters'}
        {active ? ` (${active} on)` : ''}
      </button>
      <div className={`${open ? 'grid' : 'hidden'} gap-3 md:grid ${className}`}>{children}</div>
    </>
  )
}
