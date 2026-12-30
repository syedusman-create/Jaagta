'use client'

import { Heart } from 'lucide-react'
import Link from 'next/link'
import { useSyncExternalStore } from 'react'

import { cn } from '@/lib/utils'

// Homes a visitor keeps, on their own device only. One list for each agency.
const listeners = new Set<() => void>()
const key = (base: string) => `saved:${base}`
function read(base: string) {
  try { return localStorage.getItem(key(base)) ?? '' } catch { return '' }
}
function subscribe(changed: () => void) {
  listeners.add(changed)
  window.addEventListener('storage', changed)
  return () => { listeners.delete(changed); window.removeEventListener('storage', changed) }
}
const useSaved = (base: string) => useSyncExternalStore(subscribe, () => read(base), () => '').split(',').filter(Boolean)

export function SaveHome({ base, id, title, className }: { base: string; id: string; title: string; className?: string }) {
  const saved = useSaved(base)
  const on = saved.includes(id)
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={`${on ? 'Saved' : 'Save'}: ${title}`}
      onClick={() => {
        try { localStorage.setItem(key(base), (on ? saved.filter((one) => one !== id) : [...saved, id].slice(-30)).join(',')) } catch { /* A private window may refuse. Nothing is saved then. */ }
        for (const changed of listeners) changed()
      }}
      className={cn('grid size-11 place-items-center rounded-full bg-white/95 text-brand-navy shadow-sm hover:bg-white', className)}
    >
      <Heart className={cn('size-5', on && 'fill-brand-gold text-brand-gold-dark')} aria-hidden="true" />
    </button>
  )
}

export function SavedLink({ base }: { base: string }) {
  const saved = useSaved(base)
  if (!saved.length) return null
  return <Link href={`${base}/homes?ids=${saved.join(',')}`} className="inline-flex items-center gap-1.5 whitespace-nowrap hover:underline"><Heart className="size-4 fill-brand-gold text-brand-gold-dark" aria-hidden="true" />Saved ({saved.length})</Link>
}
