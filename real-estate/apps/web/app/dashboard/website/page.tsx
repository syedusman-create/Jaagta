import Link from 'next/link'
import { ExternalLink } from 'lucide-react'

import { SiteEditor } from '@/components/website/site-editor'
import { createClient } from '@/lib/backend/server'
import { siteAddress } from '@/lib/site/types'

export default async function WebsitePage() {
  const backend = await createClient()
  const [siteResult, tenantResult] = await Promise.all([
    backend.from('agency_sites').select('*').maybeSingle(),
    backend.from('tenants').select('name').maybeSingle(),
  ])

  if (siteResult.error || tenantResult.error) {
    throw new Error(siteResult.error?.message ?? tenantResult.error?.message)
  }

  const site = siteResult.data
  const suggestedSlug = siteAddress(tenantResult.data?.name ?? '')

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Website</h1>
          <p className="mt-1 text-sm text-muted-foreground">Your own page for buyers. Enquiries from it become leads, with a task to call back.</p>
        </div>
        {site?.is_published ? (
          <Link href={`/${site.slug}`} target="_blank" className="inline-flex h-9 items-center gap-2 rounded-md border bg-card px-4 text-sm font-medium hover:bg-muted">
            Open website <ExternalLink className="size-4" aria-hidden="true" />
          </Link>
        ) : null}
      </div>
      <SiteEditor site={site} suggestedSlug={suggestedSlug} />
    </div>
  )
}
