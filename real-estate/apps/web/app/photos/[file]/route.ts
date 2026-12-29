import { hasPhotoStorage, readPhoto } from '@/lib/photos/storage'

// Photos are for buyers to see, so anyone with the address can open one. The address
// holds a random id that only the agency and its published website give out.
const FILE = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}(-small)?\.jpg$/

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params
  const photo = hasPhotoStorage && FILE.test(file) ? await readPhoto(file) : null
  if (!photo) return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } })

  return new Response(photo as BodyInit, {
    headers: {
      'content-type': 'image/jpeg',
      'x-content-type-options': 'nosniff',
      // An id never changes its picture. A day, so that a removed photo doesn't stay around for long
      'cache-control': 'public, max-age=86400',
    },
  })
}
