'use client'

import { useRef, useState, useTransition } from 'react'

import { addPhoto, makeCover, removePhoto, setKind } from '@/app/dashboard/inventory/[id]/photo-actions'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { shrinkPhoto } from '@/lib/photos/shrink'
import { photoUrl } from '@/lib/photos/url'

const LIMIT = 20
const small = 'h-9 rounded-md border bg-card px-3 text-sm font-medium hover:bg-muted disabled:opacity-60'

/** The pictures of a home, or of a whole project with of="project". */
export function HomePhotos({ of = 'home', ownerId, photos: all, canManage }: { of?: 'home' | 'project'; ownerId: string; photos: { id: string; kind: string }[]; canManage: boolean }) {
  // Plans last, so that the first photo is the cover
  const photos = [...all.filter((one) => one.kind !== 'plan'), ...all.filter((one) => one.kind === 'plan')]
  const input = useRef<HTMLInputElement>(null)
  const [pending, start] = useTransition()
  const [progress, setProgress] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const [removing, setRemoving] = useState<string | null>(null)

  const add = (files: File[]) =>
    start(async () => {
      setErrors([])
      const problems: string[] = []
      for (const [index, file] of files.entries()) {
        setProgress(`Adding ${index + 1} of ${files.length}…`)
        try {
          const photo = await shrinkPhoto(file).catch(() => null)
          if (!photo) {
            problems.push(`${file.name}: this file is not a photo we can use.`)
            continue
          }
          const form = new FormData()
          form.set('large', photo.large, 'large.jpg')
          form.set('small', photo.small, 'small.jpg')
          const result = await addPhoto(of, ownerId, form)
          if (!result.ok) problems.push(`${file.name}: ${result.message}`)
        } catch {
          problems.push(`${file.name}: it could not be sent. Check your connection and try again.`)
        }
      }
      setProgress('')
      setErrors(problems)
    })

  const change = (action: (of: 'home' | 'project', ownerId: string, id: string) => ReturnType<typeof removePhoto>, id: string) =>
    start(async () => {
      const result = await action(of, ownerId, id).catch(() => ({ ok: false, message: 'That did not work. Please try again.' }))
      setErrors(result.ok ? [] : [result.message])
      setRemoving(null)
    })

  if (!photos.length && !canManage) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle>Photos{photos.length ? ` (${photos.length})` : ''}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {photos.length ? (
          <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
            {photos.map(({ id, kind }, index) => (
              <li key={id} className="space-y-2">
                <a href={photoUrl(id)} target="_blank" rel="noreferrer" className="block">
                  {/* Already the right size, so the image optimiser has nothing to add */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photoUrl(id, 'small')} alt={kind === 'plan' ? 'Floor plan' : `Photo ${index + 1}`} loading="lazy" className={`aspect-[4/3] w-full rounded-lg bg-muted ${kind === 'plan' ? 'object-contain' : 'object-cover'}`} />
                </a>
                {kind === 'concept' ? <p className="text-sm">Labelled as computer-made on your website.</p> : null}
                {canManage ? (
                  removing === id ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <button type="button" disabled={pending} onClick={() => change(removePhoto, id)} className={`${small} text-destructive`}>
                        Remove for good
                      </button>
                      <button type="button" disabled={pending} onClick={() => setRemoving(null)} className={small}>
                        Keep
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      {kind === 'plan' ? (
                        <span className="inline-flex h-9 items-center text-sm font-medium">Floor plan</span>
                      ) : index === 0 ? (
                        <span className="inline-flex h-9 items-center text-sm font-medium">Cover</span>
                      ) : (
                        <button type="button" disabled={pending} aria-label={`Make photo ${index + 1} the cover`} onClick={() => change(makeCover, id)} className={small}>
                          Make cover
                        </button>
                      )}
                      <button type="button" disabled={pending} onClick={() => change((which, owner, photo) => setKind(which, owner, photo, kind === 'photo'), id)} className={small}>
                        {kind !== 'photo' ? 'It’s a photo' : of === 'project' ? 'It’s computer-made' : 'It’s a floor plan'}
                      </button>
                      <button type="button" disabled={pending} aria-label={`Remove photo ${index + 1}`} onClick={() => setRemoving(id)} className={small}>
                        Remove
                      </button>
                    </div>
                  )
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">{of === 'project' ? 'No photos yet. Use only pictures you may show, such as your own or ones the builder gave you.' : 'No photos yet. They appear on your website with this home.'}</p>
        )}

        {canManage ? (
          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={input}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              hidden
              aria-label="Choose photos"
              onChange={(event) => {
                const files = [...(event.target.files ?? [])]
                event.target.value = ''
                if (files.length) add(files)
              }}
            />
            <Button type="button" size="lg" disabled={pending || photos.length >= LIMIT} onClick={() => input.current?.click()}>
              Add photos
            </Button>
            <p role="status" className="text-sm text-muted-foreground">
              {progress || (photos.length >= LIMIT ? `This ${of} has the most photos it can have, ${LIMIT}.` : '')}
            </p>
          </div>
        ) : null}
        {errors.length ? (
          <ul role="alert" className="space-y-1 text-sm text-destructive">
            {errors.map((error) => (
              <li key={error} className="break-words">
                {error}
              </li>
            ))}
          </ul>
        ) : null}
      </CardContent>
    </Card>
  )
}
