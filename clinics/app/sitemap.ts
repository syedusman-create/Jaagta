import type { MetadataRoute } from 'next'

import { createPublicClient } from '@/lib/backend/public'
import { addressOf, isDemo } from '@/lib/seo'

export const dynamic = 'force-dynamic'

/** Every clinic page that is online, for search engines */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { data, error } = await createPublicClient().rpc('published_practices')
  // An empty list would tell search engines that every page is gone
  if (error) throw new Error(error.message)
  return (data as { slug: string; topics: string[]; people: string[] }[]).filter((one) => !isDemo(one.slug)).flatMap(({ slug, topics, people }) => [
    { url: addressOf(slug) },
    ...topics.map((topic) => ({ url: addressOf(slug, `/treats/${topic}`) })),
    // Someone working alone is described on the front page
    ...(people.length > 1 ? people.map((id) => ({ url: addressOf(slug, `/people/${id}`) })) : []),
  ])
}
