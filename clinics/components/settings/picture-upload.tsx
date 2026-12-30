'use client'

import { useRef, useState, useTransition } from 'react'

import { addPicture } from '@/app/dashboard/settings/website/actions'
import { Button } from '@/components/ui/button'

const LIMIT = 300_000

/** Makes a picture small enough for a phone connection. Redrawing it also drops the place it was taken. */
async function shrink(file: File, longest: number) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  for (let size = longest; size >= 400; size = Math.round(size * 0.8)) {
    const scale = Math.min(1, size / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext('2d')!
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    // Safari can't write WebP and gives a PNG instead
    let blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/webp', 0.82))
    if (blob?.type !== 'image/webp') blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.82))
    if (blob && blob.size <= LIMIT) return { blob, width: canvas.width, height: canvas.height }
  }
  throw new Error('too large')
}

export function PictureUpload({ professional, label, longest = 1400, captions = false }: { professional?: string; label: string; longest?: number; captions?: boolean }) {
  const input = useRef<HTMLInputElement>(null)
  const caption = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('')
  const [pending, begin] = useTransition()

  const upload = (file: File) =>
    begin(async () => {
      setMessage('')
      let small
      try {
        small = await shrink(file, longest)
      } catch {
        setMessage('This picture could not be opened. Try a JPEG or PNG.')
        return
      }
      const form = new FormData()
      form.set('file', small.blob)
      form.set('width', String(small.width))
      form.set('height', String(small.height))
      form.set('caption', caption.current?.value ?? '')
      if (professional) form.set('professional', professional)
      const result = await addPicture(form).catch(() => ({ ok: false, message: 'We could not reach the server. Try again.' }))
      setMessage(result.message)
      if (result.ok && caption.current) caption.current.value = ''
    })

  return (
    <div className="space-y-3">
      {captions ? <label className="block space-y-1.5"><span className="block text-sm font-semibold">What it shows (optional)</span><input ref={caption} type="text" maxLength={120} placeholder="The exercise room" /></label> : null}
      <input ref={input} type="file" accept="image/*" className="sr-only" aria-label={label} tabIndex={-1} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) upload(file) }} />
      <Button type="button" variant="outline" className="h-10 px-4" disabled={pending} onClick={() => input.current?.click()}>{pending ? 'Adding…' : label}</Button>
      <p role="status" className="text-sm font-medium empty:hidden">{message}</p>
    </div>
  )
}
