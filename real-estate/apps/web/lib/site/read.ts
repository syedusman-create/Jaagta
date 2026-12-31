import 'server-only'

import { notFound, permanentRedirect } from 'next/navigation'
import { cache } from 'react'

import { createPublicClient } from '@/lib/backend/public'
import { pageOf } from '@/lib/links'
import type { AgencySite } from '@/lib/site/types'

/** One read for the whole page. Null when there is no such website, or it is hidden. */
export const readSite = cache(async (slug: string) => {
  if (!/^[a-z0-9-]{3,40}$/i.test(slug)) return null
  const { data, error } = await createPublicClient().rpc('agency_site', { p_slug: slug })
  if (error) throw new Error('This website could not be loaded. Please try again.')
  return data as AgencySite | null
})

/** For a page that isn't there: an address the agency used before leads to the same page at the new one. */
export async function leaveSite(slug: string, inside = ''): Promise<never> {
  if (/^[a-z0-9-]{3,60}$/i.test(slug)) {
    const { data, error } = await createPublicClient().rpc('agency_moved', { p_slug: slug })
    if (error) throw new Error(error.message)
    if (data) permanentRedirect(pageOf(data as string, inside))
  }
  notFound()
}
