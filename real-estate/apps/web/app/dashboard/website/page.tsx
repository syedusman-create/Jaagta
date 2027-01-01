import Link from 'next/link'
import { pageOf } from '@/lib/links'
import { ExternalLink } from 'lucide-react'

import { Areas, Questions, SitePicture } from '@/components/website/site-parts'
import { SiteEditor } from '@/components/website/site-editor'
import { createClient } from '@/lib/backend/server'
import { siteAddress } from '@/lib/site/types'

export default async function WebsitePage() {
  const backend = await createClient()
  const [siteResult, tenantResult, areasResult, questionsResult] = await Promise.all([
    backend.from('agency_sites').select('*').maybeSingle(),
    backend.from('tenants').select('name').maybeSingle(),
    backend.from('site_areas').select('id, name, about').order('created_at'),
    backend.from('site_questions').select('id, question, answer').order('created_at'),
  ])

  if (siteResult.error || tenantResult.error) {
    throw new Error(siteResult.error?.message ?? tenantResult.error?.message)
  }

  if (areasResult.error || questionsResult.error) throw new Error(areasResult.error?.message ?? questionsResult.error?.message)

  const site = siteResult.data
  const suggestedSlug = siteAddress(tenantResult.data?.name ?? '')

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Website</h1>
          <p className="mt-1 text-sm text-muted-foreground">Your own website. It shows the homes you list. Everyone who writes to you there becomes a buyer, with a task to call them back.</p>
        </div>
        {site?.is_published ? (
          <Link href={pageOf(site.slug)} target="_blank" className="inline-flex h-9 items-center gap-2 rounded-md border bg-card px-4 text-sm font-medium hover:bg-muted">
            Open website <ExternalLink className="size-4" aria-hidden="true" />
          </Link>
        ) : null}
      </div>
      <SiteEditor site={site} suggestedSlug={suggestedSlug} />
      {site ? <SitePicture kind="cover" id={site.cover} concept={site.cover_concept} /> : null}
      {site ? <SitePicture kind="logo" id={site.logo} /> : null}
      {site ? <SitePicture kind="portrait" id={site.portrait} /> : null}
      <Areas areas={areasResult.data ?? []} />
      <Questions questions={questionsResult.data ?? []} />
    </div>
  )
}
