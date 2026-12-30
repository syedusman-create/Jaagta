import { createPublicClient } from '@/lib/backend/public'
import { createClient } from '@/lib/backend/server'

type Row = { type: string; data: string; public: boolean } | null

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response(null, { status: 404 })
  let { data, error } = await createPublicClient().rpc('picture', { p_id: id })
  // Before the page is online, only the team can see it
  if (!error && !data) ({ data, error } = await (await createClient()).rpc('picture', { p_id: id }))
  if (error) return new Response(null, { status: 503 })
  const picture = data as Row
  if (!picture) return new Response(null, { status: 404 })
  return new Response(Buffer.from(picture.data, 'base64'), {
    headers: {
      'content-type': picture.type,
      'x-content-type-options': 'nosniff',
      // A changed picture gets a new id. A removed one is gone within a day.
      'cache-control': picture.public ? 'public, max-age=86400, s-maxage=86400' : 'private, no-store',
    },
  })
}
