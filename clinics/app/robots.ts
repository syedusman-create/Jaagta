import type { MetadataRoute } from 'next'

import { CLINICS } from '@/lib/links'

// Open to every search engine and AI assistant. Private pages say "noindex" themselves, and a crawler has to be let in to read that.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/' }, sitemap: `${CLINICS}/sitemap.xml` }
}
