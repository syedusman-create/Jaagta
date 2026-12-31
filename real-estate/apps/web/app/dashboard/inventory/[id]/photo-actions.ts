'use server'

import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'

import { can } from '@/lib/auth/access'
import { NOT_CHANGED } from '@/lib/backend/messages'
import { createClient } from '@/lib/backend/server'
import { deletePhoto, hasPhotoStorage, savePhoto } from '@/lib/photos/storage'
import { emptyPhotoTrash } from '@/lib/photos/trash'

type Result = { ok: boolean; message: string }

type Owner = 'home' | 'project'

/** Homes and projects keep their pictures alike, each in its own table. */
const TABLES = {
  home: { table: 'home_photos', page: '/dashboard/inventory/', kinds: ['photo', 'plan'] },
  project: { table: 'project_photos', page: '/dashboard/inventory/projects/', kinds: ['photo', 'concept'] },
} as const

const MAX_BYTES = 3_000_000
const failed = (message: string): Result => ({ ok: false, message })

async function jpeg(value: FormDataEntryValue | null) {
  if (!(value instanceof File) || value.size > MAX_BYTES) return null
  const bytes = new Uint8Array(await value.arrayBuffer())
  return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff ? bytes : null
}

export async function addPhoto(of: Owner, ownerId: string, form: FormData): Promise<Result> {
  if (!hasPhotoStorage) return failed('Photo storage is not connected.')
  if (!TABLES[of] || !(await can('inventory.manage'))) return failed(NOT_CHANGED)
  const [large, small] = await Promise.all([jpeg(form.get('large')), jpeg(form.get('small'))])
  if (!large || !small) return failed('This file is not a photo we can use.')

  const backend = await createClient()
  const { data: owner, error: ownerError } = await backend.from(of === 'home' ? 'units' : 'projects').select('id').eq('id', ownerId).maybeSingle()
  if (ownerError) return failed(ownerError.message)
  if (!owner) return failed(NOT_CHANGED)

  // The picture first: a photo in the list always has its file
  const id = randomUUID()
  try {
    await savePhoto(id, { large, small })
  } catch (error) {
    console.error('Saving a photo failed', error)
    return failed('The photo could not be saved. Please try again.')
  }

  const { error } = of === 'home' ? await backend.from('home_photos').insert({ id, unit_id: ownerId }) : await backend.from('project_photos').insert({ id, project_id: ownerId })
  if (error) {
    await deletePhoto(id).catch((reason) => console.error('Left a photo without a home', id, reason))
    return failed(error.message)
  }

  revalidatePath(`${TABLES[of].page}${ownerId}`)
  return { ok: true, message: '' }
}

export async function removePhoto(of: Owner, ownerId: string, id: string): Promise<Result> {
  if (!TABLES[of]) return failed(NOT_CHANGED)
  const backend = await createClient()
  // The database decides whether this person may remove it; only then the file goes
  const { data, error } = await backend.from(TABLES[of].table).delete().eq('id', id).select('id')
  if (error) return failed(error.message)
  if (!data?.length) return failed(NOT_CHANGED)
  await emptyPhotoTrash()

  revalidatePath(`${TABLES[of].page}${ownerId}`)
  return { ok: true, message: '' }
}

/** A floor plan is shown apart from a home's photos. A concept picture of a project is labelled as one. */
export async function setKind(of: Owner, ownerId: string, id: string, special: boolean): Promise<Result> {
  if (!TABLES[of]) return failed(NOT_CHANGED)
  const { data, error } = await (await createClient()).from(TABLES[of].table).update({ kind: TABLES[of].kinds[special ? 1 : 0] }).eq('id', id).select('id')
  if (error) return failed(error.message)
  if (!data?.length) return failed(NOT_CHANGED)
  revalidatePath(`${TABLES[of].page}${ownerId}`)
  return { ok: true, message: '' }
}

export async function makeCover(of: Owner, ownerId: string, id: string): Promise<Result> {
  if (!TABLES[of]) return failed(NOT_CHANGED)
  const backend = await createClient()
  const { data: first, error: firstError } = of === 'home'
    ? await backend.from('home_photos').select('position').eq('unit_id', ownerId).order('position').limit(1).maybeSingle()
    : await backend.from('project_photos').select('position').eq('project_id', ownerId).order('position').limit(1).maybeSingle()
  if (firstError) return failed(firstError.message)
  const { data, error } = await backend.from(TABLES[of].table).update({ position: (first?.position ?? 0) - 1 }).eq('id', id).select('id')
  if (error) return failed(error.message)
  if (!data?.length) return failed(NOT_CHANGED)

  revalidatePath(`${TABLES[of].page}${ownerId}`)
  return { ok: true, message: '' }
}

/** The agent's portrait, the agency's logo or the picture at the top of its website, or none. Kept with the photos of homes. */
export async function setSitePicture(kind: 'portrait' | 'logo' | 'cover', form: FormData | null): Promise<Result> {
  if (!['portrait', 'logo', 'cover'].includes(kind)) return failed(NOT_CHANGED)
  const backend = await createClient()
  const id = form ? randomUUID() : null
  if (form && id) {
    if (!hasPhotoStorage) return failed('Photo storage is not connected.')
    if (!(await can('inventory.manage'))) return failed(NOT_CHANGED)
    const [large, small] = await Promise.all([jpeg(form.get('large')), jpeg(form.get('small'))])
    if (!large || !small) return failed('This file is not a photo we can use.')
    const saved = await savePhoto(id, { large, small }).then(() => true, (error) => { console.error('Saving a website picture failed', kind, error); return false })
    if (!saved) return failed('The photo could not be saved. Please try again.')
  }
  const { data: site } = await backend.from('agency_sites').select('tenant_id').maybeSingle()
  const { data, error } = site ? await backend.from('agency_sites').update(kind === 'cover' ? { cover: id, cover_concept: false } : kind === 'logo' ? { logo: id } : { portrait: id }).eq('tenant_id', site.tenant_id).select('tenant_id') : { data: null, error: null }
  if (error || !data?.length) {
    if (id) await deletePhoto(id).catch((reason) => console.error('Left a picture without a website', id, reason))
    return failed(error?.message ?? (site ? NOT_CHANGED : 'Save your website first, then add the photo.'))
  }
  await emptyPhotoTrash()
  revalidatePath('/dashboard/website')
  return { ok: true, message: id ? 'Added.' : 'Removed.' }
}

/** Whether the picture at the top of the website is made with a computer. The website then says so. */
export async function setCoverConcept(concept: boolean): Promise<Result> {
  const backend = await createClient()
  const { data: site } = await backend.from('agency_sites').select('tenant_id').maybeSingle()
  const { data, error } = site ? await backend.from('agency_sites').update({ cover_concept: concept === true }).eq('tenant_id', site.tenant_id).select('tenant_id') : { data: null, error: null }
  if (error || !data?.length) return failed(error?.message ?? NOT_CHANGED)
  revalidatePath('/dashboard/website')
  return { ok: true, message: concept ? 'Labelled as computer-made on your website.' : 'The label is off.' }
}
