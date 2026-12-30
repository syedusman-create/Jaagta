'use server'

import { revalidatePath } from 'next/cache'

import { createClient } from '@/lib/backend/server'
import { explain, type Result } from '@/lib/result'
import { STARTERS } from '@/lib/starters'

const text = (form: FormData, name: string) => String(form.get(name) ?? '').replace(/\r\n/g, '\n').trim()
const no = (message: string): Result => ({ ok: false, message })
const slugOf = (name: string) => name.toLowerCase().normalize('NFKD').replace(/[’'\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').slice(0, 60).replace(/^-+|-+$/g, '')

function finish({ data, error }: { data: unknown[] | null; error: { code?: string; message: string } | null }, message = 'Saved.'): Result {
  if (error?.code === '23505') return no('There is already a page with this name.')
  if (error) return no(explain(error))
  if (!data?.length) return no('Nothing was changed. You may not have permission to do this.')
  revalidatePath('/', 'layout')
  return { ok: true, message }
}
const practiceId = async (backend: Awaited<ReturnType<typeof createClient>>) => (await backend.rpc('my_practice')).data as string

export async function saveTopic(id: string | null, _: Result, form: FormData): Promise<Result> {
  const name = text(form, 'name')
  if (!slugOf(name)) return no('Give it a name, in English letters.')
  const fields = {
    name, summary: text(form, 'summary'), about: text(form, 'about'), urgent: text(form, 'urgent'), is_shown: form.get('is_shown') === 'on',
    steps: text(form, 'steps').split('\n').map((one) => one.trim()).filter(Boolean).slice(0, 8),
  }
  if (fields.is_shown && !fields.about) return no('Write something about it before you show it.')
  const backend = await createClient()
  // The address stays when the name changes, so shared links keep working
  return finish(id ? await backend.from('topics').update(fields).eq('id', id).select('id') : await backend.from('topics').insert({ ...fields, slug: slugOf(name), practice_id: await practiceId(backend), position: Math.floor(Date.now() / 1000) - 1_700_000_000 }).select('id'))
}
export async function removeTopic(id: string) {
  const { error } = await (await createClient()).from('topics').delete().eq('id', id).select('id')
  if (error) throw new Error(error.message)
  revalidatePath('/', 'layout')
}
export async function addStarters(_: Result, form: FormData): Promise<Result> {
  const chosen = STARTERS.flatMap((one) => one.topics).filter((one) => form.getAll('topic').includes(one.name))
  if (!chosen.length) return no('Choose at least one.')
  const backend = await createClient()
  const practice = await practiceId(backend)
  const position = Math.floor(Date.now() / 1000) - 1_700_000_000
  return finish(await backend.from('topics').insert(chosen.map((one, index) => ({ ...one, slug: slugOf(one.name), practice_id: practice, position: position + index }))).select('id'), 'Added as drafts. Read each one, change what you don’t agree with, then show it.')
}

export async function saveQuestion(id: string | null, _: Result, form: FormData): Promise<Result> {
  const fields = { question: text(form, 'question'), answer: text(form, 'answer') }
  if (!fields.question || !fields.answer) return no('Write the question and the answer.')
  const backend = await createClient()
  return finish(id ? await backend.from('questions').update(fields).eq('id', id).select('id') : await backend.from('questions').insert({ ...fields, practice_id: await practiceId(backend) }).select('id'))
}
export async function removeQuestion(id: string) {
  const { error } = await (await createClient()).from('questions').delete().eq('id', id).select('id')
  if (error) throw new Error(error.message)
  revalidatePath('/', 'layout')
}

const isWebp = (bytes: Buffer) => bytes.subarray(0, 4).toString('latin1') === 'RIFF' && bytes.subarray(8, 12).toString('latin1') === 'WEBP'
const isJpeg = (bytes: Buffer) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff

export async function addPicture(form: FormData): Promise<Result> {
  const file = form.get('file')
  if (!(file instanceof Blob) || !file.size || file.size > 310_000) return no('This picture is too large.')
  const bytes = Buffer.from(await file.arrayBuffer())
  const type = isWebp(bytes) ? 'image/webp' : isJpeg(bytes) ? 'image/jpeg' : null
  if (!type) return no('Use a JPEG, PNG or WebP picture.')
  const { error } = await (await createClient()).rpc('add_picture', {
    p_professional: text(form, 'professional') || null, p_caption: text(form, 'caption').slice(0, 120), p_width: Number(text(form, 'width')), p_height: Number(text(form, 'height')), p_type: type, p_data: bytes.toString('base64'),
  })
  if (error) return no(explain(error))
  revalidatePath('/', 'layout')
  return { ok: true, message: 'Added.' }
}
export async function removePicture(id: string) {
  const { error } = await (await createClient()).from('pictures').delete().eq('id', id).select('id')
  if (error) throw new Error(error.message)
  revalidatePath('/', 'layout')
}
