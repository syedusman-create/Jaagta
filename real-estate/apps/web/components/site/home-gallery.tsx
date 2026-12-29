'use client'

import { X } from 'lucide-react'
import { useRef, useState } from 'react'

import { photoUrl } from '@/lib/photos/url'

/** The cover of a home, which opens all of its photos. */
export function HomeGallery({ photos, title }: { photos: string[]; title: string }) {
  const dialog = useRef<HTMLDialogElement>(null)
  // The large photos load only for someone who opens them
  const [open, setOpen] = useState(false)

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true)
          dialog.current?.showModal()
        }}
        className="relative block w-full focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-brand-gold"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photoUrl(photos[0]!, 'small')} alt={title} loading="lazy" className="aspect-[4/3] w-full bg-brand-navy/10 object-cover" />
        <span className="absolute right-3 bottom-3 rounded-md bg-brand-navy px-3 py-1.5 text-sm font-semibold text-white">
          {photos.length === 1 ? 'View photo' : `View ${photos.length} photos`}
        </span>
      </button>

      <dialog
        ref={dialog}
        aria-label={`Photos of ${title}`}
        onClose={() => setOpen(false)}
        className="m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto overscroll-contain bg-brand-navy-deep p-0 text-white"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 bg-brand-navy-deep px-5 py-3">
          <p className="min-w-0 truncate font-semibold">{title}</p>
          <button type="button" onClick={() => dialog.current?.close()} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-lg border border-white/30 px-4 font-semibold hover:bg-white/10">
            <X className="size-5" aria-hidden="true" /> Close
          </button>
        </div>
        {open ? (
          <div className="mx-auto max-w-4xl space-y-3 px-0 pb-10 sm:px-5">
            {photos.map((id, index) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={id} src={photoUrl(id)} alt={`${title}, photo ${index + 1} of ${photos.length}`} loading="lazy" className="min-h-40 w-full bg-white/5" />
            ))}
          </div>
        ) : null}
      </dialog>
    </>
  )
}
