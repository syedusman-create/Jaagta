'use client'

import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { photoUrl } from '@/lib/photos/url'
import { cn } from '@/lib/utils'

/** The photos of a home. A few on a computer, swiped on a phone, and all of them large when opened. */
export function HomeGallery({ photos, title }: { photos: string[]; title: string }) {
  const dialog = useRef<HTMLDialogElement>(null)
  // The large photos load only for someone who opens them
  const [open, setOpen] = useState<number | null>(null)
  const [at, setAt] = useState(0)
  const few = photos.slice(0, photos.length >= 5 ? 5 : photos.length >= 3 ? 3 : 1)

  useEffect(() => {
    if (open !== null) document.getElementById(`photo-${open}`)?.scrollIntoView({ block: 'start' })
  }, [open])

  const show = (index: number) => { setOpen(index); dialog.current?.showModal() }

  return (
    <>
      <div className="relative">
        <ul onScroll={(event) => setAt(Math.round(event.currentTarget.scrollLeft / event.currentTarget.clientWidth))} className="flex snap-x snap-mandatory overflow-x-auto sm:hidden [scrollbar-width:none]">
          {photos.map((id, index) => <li key={id} className="w-full shrink-0 snap-center"><Shot id={id} label={`${title}, photo ${index + 1}. Open all`} onClick={() => show(index)} eager={index === 0} className="aspect-[4/3]" /></li>)}
        </ul>
        <div className={cn('hidden gap-2 overflow-hidden rounded-2xl sm:grid', few.length === 5 ? 'grid-cols-4 grid-rows-2' : few.length === 3 ? 'grid-cols-3 grid-rows-2' : '')}>
          {few.map((id, index) => <Shot key={id} id={id} large={index === 0} label={`${title}, photo ${index + 1}. Open all`} onClick={() => show(index)} eager className={index === 0 && few.length > 1 ? 'col-span-2 row-span-2 aspect-[4/3]' : few.length === 1 ? 'aspect-[21/9]' : ''} />)}
        </div>
        <button type="button" onClick={() => show(0)} className="absolute right-4 bottom-4 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-brand-navy shadow-sm">
          <span className="sm:hidden">{Math.min(at + 1, photos.length)} of {photos.length}</span><span className="hidden sm:inline">{photos.length === 1 ? 'Open photo' : `All ${photos.length} photos`}</span>
        </button>
      </div>

      <dialog ref={dialog} aria-label={`Photos of ${title}`} onClose={() => setOpen(null)} className="m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto overscroll-contain bg-brand-navy-deep p-0 text-white">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 bg-brand-navy-deep px-5 py-3">
          <p className="min-w-0 truncate font-semibold">{title}</p>
          <button type="button" onClick={() => dialog.current?.close()} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-lg border border-white/30 px-4 font-semibold hover:bg-white/10"><X className="size-5" aria-hidden="true" /> Close</button>
        </div>
        {open !== null ? (
          <div className="mx-auto max-w-5xl space-y-3 pb-10 sm:px-5">
            {photos.map((id, index) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={id} id={`photo-${index}`} src={photoUrl(id)} alt={`${title}, photo ${index + 1} of ${photos.length}`} loading={index <= open ? 'eager' : 'lazy'} className="min-h-60 w-full scroll-mt-20 bg-white/5" />
            ))}
          </div>
        ) : null}
      </dialog>
    </>
  )
}

function Shot({ id, label, onClick, className, large = false, eager = false }: { id: string; label: string; onClick: () => void; className?: string; large?: boolean; eager?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className={cn('relative block w-full overflow-hidden bg-brand-navy/10 focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-brand-gold', className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photoUrl(id, large ? 'large' : 'small')} alt="" loading={eager ? 'eager' : 'lazy'} className="absolute inset-0 size-full object-cover" />
    </button>
  )
}
