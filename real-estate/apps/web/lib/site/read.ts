import 'server-only'

import { cache } from 'react'

import { createPublicClient } from '@/lib/backend/public'
import type { AgencySite } from '@/lib/site/types'

/** One read for the whole page. Null when there is no such website, or it is hidden. */
export const readSite = cache(async (slug: string) => {
  if (!/^[a-z0-9-]{3,40}$/i.test(slug)) return null
  const { data, error } = await createPublicClient().rpc('agency_site', { p_slug: slug })
  if (error) throw new Error('This website could not be loaded. Please try again.')
  return data as AgencySite | null
})
