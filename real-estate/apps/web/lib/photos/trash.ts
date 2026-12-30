import 'server-only'

import { createClient } from '@/lib/backend/server'
import { deletePhoto, hasPhotoStorage } from '@/lib/photos/storage'

/** Deletes the files of photos that the database no longer has. Never fails: what is left waits for the next time. */
export async function emptyPhotoTrash() {
  if (!hasPhotoStorage) return
  try {
    const backend = await createClient()
    const { data, error } = await backend.rpc('photo_trash')
    if (error) throw new Error(error.message)
    const done: string[] = []
    // A list of ids comes back plain, or with the function's name on each
    for (const row of (data ?? []) as (string | { photo_trash: string })[]) {
      const id = typeof row === 'string' ? row : row.photo_trash
      await deletePhoto(id).then(() => done.push(id), (reason) => console.error('A photo file was not deleted', id, reason))
    }
    if (!done.length) return
    const emptied = await backend.rpc('empty_photo_trash', { p_ids: done.join(',') })
    if (emptied.error) throw new Error(emptied.error.message)
  } catch (reason) {
    console.error('The photo clean-up stopped', reason)
  }
}
