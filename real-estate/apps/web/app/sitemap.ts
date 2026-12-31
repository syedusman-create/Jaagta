import type { MetadataRoute } from 'next'

import { createPublicClient } from '@/lib/backend/public'
import { addressOf, isDemo } from '@/lib/site/seo'
import { areaPage, siteAreas, worthFinding } from '@/lib/site/types'

export const dynamic = 'force-dynamic'

type Listed = { slug: string; takes_owners: boolean; area_guides: { name: string; about: string }[]; projects: string[]; homes: { id: string; project: string; locality: string | null; listed_at: string }[] }

/** Every page of every agency's website that is online, for search engines */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { data, error } = await createPublicClient().rpc('published_agencies')
  // An empty list would tell search engines that every page is gone
  if (error) throw new Error(error.message)
  return (data as unknown as Listed[]).filter((one) => !isDemo(one.slug)).flatMap((site) => {
    const areas = new Set(siteAreas(site).filter(worthFinding).map((area) => areaPage(area.name)).filter((one) => one !== null))
    return [
      { url: addressOf(site.slug) },
      ...(site.homes.length ? [{ url: addressOf(site.slug, '/homes') }] : []),
      ...(site.projects.length ? [{ url: addressOf(site.slug, '/projects') }] : []),
      { url: addressOf(site.slug, '/buying-guide') },
      ...(site.takes_owners ? [{ url: addressOf(site.slug, '/sell') }] : []),
      ...[...areas].map((area) => ({ url: addressOf(site.slug, area) })),
      ...[...new Set([...site.projects, ...site.homes.map((home) => home.project)])].map((project) => ({ url: addressOf(site.slug, `/projects/${project}`) })),
      ...site.homes.map((home) => ({ url: addressOf(site.slug, `/homes/${home.id}`), lastModified: home.listed_at })),
    ]
  })
}
