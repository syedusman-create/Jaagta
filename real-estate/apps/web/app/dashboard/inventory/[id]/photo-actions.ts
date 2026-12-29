'use server'

import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'

import { can } from '@/lib/auth/access'
import { NOT_CHANGED } from '@/lib/backend/messages'
import { createClient } from '@/lib/backend/server'
import { deletePhoto, hasPhotoStorage, savePhoto } from '@/lib/photos/storage'

type Result = { ok: boolean; message: string }

const MAX_BYTES = 3_000_000
const failed = (message: string): Result => ({ ok: false, message })

async function jpeg(value: FormDataEntryValue | null) {
  if (!(value instanceof File) || value.size > MAX_BYTES) return null
  const bytes = new Uint8Array(await value.arrayBuffer())
  return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff ? bytes : null
}

export async function addPhoto(unitId: string, form: FormData): Promise<Result> {
  if (!hasPhotoStorage) return failed('Photo storage is not connected.')
  if (!(await can('inventory.manage'))) return failed(NOT_CHANGED)
  const [large, small] = await Promise.all([jpeg(form.get('large')), jpeg(form.get('small'))])
  if (!large || !small) return failed('This file is not a photo we can use.')

  const backend = await createClient()
  const { data: unit, error: unitError } = await backend.from('units').select('id').eq('id', unitId).maybeSingle()
  if (unitError) return failed(unitError.message)
  if (!unit) return failed(NOT_CHANGED)

  // The picture first: a photo in the list always has its file
  const id = randomUUID()
  try {
    await savePhoto(id, { large, small })
  } catch (error) {
    console.error('Saving a photo failed', error)
    return failed('The photo could not be saved. Please try again.')
  }

  const { error } = await backend.from('home_photos').insert({ id, unit_id: unitId })
  if (error) {
    await deletePhoto(id).catch((reason) => console.error('Left a photo without a home', id, reason))
    return failed(error.message)
  }

  revalidatePath(`/dashboard/inventory/${unitId}`)
  return { ok: true, message: '' }
}

export async function removePhoto(unitId: string, id: string): Promise<Result> {
  const backend = await createClient()
  // The database decides whether this person may remove it; only then the file goes
  const { data, error } = await backend.from('home_photos').delete().eq('id', id).select('id')
  if (error) return failed(error.message)
  if (!data?.length) return failed(NOT_CHANGED)
  await deletePhoto(id).catch((reason) => console.error('Left a photo without a home', id, reason))

  revalidatePath(`/dashboard/inventory/${unitId}`)
  return { ok: true, message: '' }
}

export async function makeCover(unitId: string, id: string): Promise<Result> {
  const backend = await createClient()
  const { data: first, error: firstError } = await backend.from('home_photos').select('position').eq('unit_id', unitId).order('position').limit(1).maybeSingle()
  if (firstError) return failed(firstError.message)
  const { data, error } = await backend
    .from('home_photos')
    .update({ position: (first?.position ?? 0) - 1 })
    .eq('id', id)
    .select('id')
  if (error) return failed(error.message)
  if (!data?.length) return failed(NOT_CHANGED)

  revalidatePath(`/dashboard/inventory/${unitId}`)
  return { ok: true, message: '' }
}
