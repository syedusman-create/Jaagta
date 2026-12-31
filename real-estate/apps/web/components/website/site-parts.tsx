'use client'

import { useActionState, useRef, useState, useTransition, type ReactNode } from 'react'

import { setCoverConcept, setSitePicture } from '@/app/dashboard/inventory/[id]/photo-actions'
import { ActionForm } from '@/components/ui/action-form'
import { Button } from '@/components/ui/button'
import { shrinkPhoto } from '@/lib/photos/shrink'
import { photoUrl } from '@/lib/photos/url'
import { removeEntry, saveArea, saveQuestion, type SiteSettingsState } from '@/lib/site/settings-actions'

const field = 'mt-1.5 block w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring'

function Part({ title, about, children }: { title: string; about: string; children: ReactNode }) {
  return <section className="overflow-hidden rounded-xl border bg-card"><div className="p-5"><h2 className="text-lg font-semibold">{title}</h2><p className="mt-1 text-sm text-muted-foreground">{about}</p></div>{children}</section>
}

const PICTURES = {
  cover: { title: 'Picture at the top', about: 'The first thing visitors see. Choose a wide picture with little going on at the left, where your headline is.', shape: 'aspect-video', add: 'Add a picture' },
  portrait: { title: 'Your photo', about: 'Buyers see who they will deal with. Choose one where your face is clear.', shape: 'aspect-[4/5] object-top', add: 'Add your photo' },
  logo: { title: 'Your logo', about: 'It appears beside your name at the top of every page. A square picture works best, without small text.', shape: 'aspect-square', add: 'Add your logo' },
}

export function SitePicture({ kind, id, concept }: { kind: keyof typeof PICTURES; id: string | null; concept?: boolean }) {
  const { title, about, shape, add } = PICTURES[kind]
  const input = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('')
  const [pending, begin] = useTransition()
  const change = (file: File | null) => begin(async () => {
    setMessage('')
    let form: FormData | null = null
    if (file) {
      const photo = await shrinkPhoto(file).catch(() => null)
      if (!photo) { setMessage('This file is not a photo we can use.'); return }
      form = new FormData()
      form.set('large', photo.large, 'large.jpg')
      form.set('small', photo.small, 'small.jpg')
    }
    setMessage((await setSitePicture(kind, form).catch(() => ({ message: 'That did not work. Please try again.' }))).message)
  })
  return (
    <Part title={title} about={about}>
      <div className="flex flex-wrap items-center gap-5 border-t p-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {id ? <img src={photoUrl(id, 'small')} alt={title} className={`${shape} w-28 rounded-lg object-cover`} /> : null}
        <div className="space-y-3">
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden aria-label={title} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) change(file) }} />
          <div className="flex gap-2"><Button type="button" variant="outline" size="lg" disabled={pending} onClick={() => input.current?.click()}>{pending ? 'Saving…' : id ? 'Change it' : add}</Button>{id ? <Button type="button" variant="ghost" size="lg" disabled={pending} onClick={() => change(null)}>Remove</Button> : null}</div>
          {kind === 'cover' && id ? <label className="flex items-center gap-2.5 text-sm"><input type="checkbox" checked={concept ?? false} disabled={pending} onChange={(event) => { const on = event.target.checked; begin(async () => setMessage((await setCoverConcept(on).catch(() => ({ message: 'That did not work. Please try again.' }))).message)) }} className="size-5 accent-[var(--action)]" />It is computer-made</label> : null}
          <p role="status" className="text-sm font-medium empty:hidden">{message}</p>
        </div>
      </div>
    </Part>
  )
}

function Entry({ summary, open, action, remove, children }: { summary: string; open?: boolean; action: (state: SiteSettingsState, form: FormData) => Promise<SiteSettingsState>; remove?: () => Promise<SiteSettingsState>; children: ReactNode }) {
  const [state, send, pending] = useActionState(action, { ok: false, message: '' })
  const [failed, setFailed] = useState('')
  const [removing, begin] = useTransition()
  return (
    <details className="border-t" open={open}>
      <summary className="cursor-pointer px-5 py-3.5 text-sm font-medium">{summary}</summary>
      <ActionForm action={send} className="space-y-4 border-t bg-muted/30 p-5">
        {children}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" size="lg" disabled={pending}>{pending ? 'Saving…' : remove ? 'Save' : 'Add'}</Button>
          {remove ? <Button type="button" variant="ghost" size="lg" disabled={removing} onClick={() => begin(async () => { const result = await remove().catch(() => ({ ok: false, message: 'That did not work. Please try again.' })); setFailed(result.ok ? '' : result.message) })}>Remove</Button> : null}
          {failed || state.message ? <p role="status" className={`text-sm font-medium ${state.ok && !failed ? '' : 'text-destructive'}`}>{failed || state.message}</p> : null}
        </div>
      </ActionForm>
    </details>
  )
}

export function Areas({ areas }: { areas: { id: string; name: string; about: string }[] }) {
  const fields = (area?: { name: string; about: string }) => (
    <>
      <label className="block text-sm font-medium">Area<input name="name" required minLength={2} maxLength={60} defaultValue={area?.name} placeholder="Whitefield" className={`${field} h-10`} /></label>
      <label className="block text-sm font-medium">What it is like<textarea name="about" rows={4} maxLength={1500} defaultValue={area?.about} placeholder="Traffic, schools, water, the metro, and who it suits" className={`${field} py-2`} /></label>
    </>
  )
  return (
    <Part title="Areas you know" about="Write what you tell a buyer on the phone. Use the same name as the area of your projects, so that the homes appear with it. Each area gets its own page, which people can find on Google.">
      {areas.map((area) => <Entry key={area.id} summary={area.name} action={saveArea.bind(null, area.id)} remove={() => removeEntry('site_areas', area.id)}>{fields(area)}</Entry>)}
      <Entry key={`new${areas.length}`} summary="Add an area" open={!areas.length} action={saveArea.bind(null, null)}>{fields()}</Entry>
    </Part>
  )
}

export function Questions({ questions }: { questions: { id: string; question: string; answer: string }[] }) {
  const fields = (one?: { question: string; answer: string }) => (
    <>
      <label className="block text-sm font-medium">Question<input name="question" required minLength={3} maxLength={160} defaultValue={one?.question} placeholder="Do buyers pay you a fee?" className={`${field} h-10`} /></label>
      <label className="block text-sm font-medium">Answer<textarea name="answer" rows={3} required maxLength={1000} defaultValue={one?.answer} className={`${field} py-2`} /></label>
    </>
  )
  return (
    <Part title="Questions people ask" about="How to visit a home, and how to check a project’s RERA number, are answered for you.">
      {questions.map((one) => <Entry key={one.id} summary={one.question} action={saveQuestion.bind(null, one.id)} remove={() => removeEntry('site_questions', one.id)}>{fields(one)}</Entry>)}
      <Entry key={`new${questions.length}`} summary="Add a question" open={!questions.length} action={saveQuestion.bind(null, null)}>{fields()}</Entry>
    </Part>
  )
}
