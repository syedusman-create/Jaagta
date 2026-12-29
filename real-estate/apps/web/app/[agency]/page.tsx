import { cache } from 'react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { MessageCircle, Phone } from 'lucide-react'

import { createPublicClient } from '@/lib/backend/public'
import { whatsappNumber, type AgencySite } from '@/lib/site/types'
import { HomesAndEnquiry } from '@/components/site/homes-and-enquiry'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ agency: string }> }

const getSite = cache(async (slug: string) => {
  if (!/^[a-z0-9-]{3,40}$/i.test(slug)) return null
  const { data, error } = await createPublicClient().rpc('agency_site', { p_slug: slug })
  if (error) throw new Error('This website could not be loaded. Please try again.')
  return data as AgencySite | null
})

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const site = await getSite((await params).agency)
  if (!site) return {}
  const description = site.headline ?? `Homes for sale and rent from ${site.name}`
  return {
    title: { absolute: site.name },
    description,
    openGraph: { title: site.name, description, type: 'website' },
  }
}

export default async function AgencySitePage({ params }: Props) {
  const site = await getSite((await params).agency)
  if (!site) notFound()

  const call = site.phone ? `tel:${site.phone.replace(/[^\d+]/g, '')}` : null
  const chat = site.whatsapp ? `https://wa.me/${whatsappNumber(site.whatsapp)}` : null

  return (
    <div className="min-h-screen bg-brand-cream pb-20 text-brand-navy sm:pb-0">
      <header className="bg-brand-navy text-brand-ivory">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <div className="flex min-h-16 items-center justify-between gap-4 border-b border-white/10 py-4">
            <span className="text-base font-bold tracking-tight">{site.name}</span>
            {call ? (
              <a href={call} className="hidden text-sm font-semibold text-brand-gold-light! hover:underline sm:block">
                {site.phone}
              </a>
            ) : null}
          </div>

          <div className="py-14 sm:py-24">
            <h1 className="max-w-4xl text-balance text-4xl font-bold leading-[1.08] tracking-[-0.035em] text-brand-ivory sm:text-6xl">
              {site.headline ?? `Find your next home with ${site.name}`}
            </h1>
            {site.areas ? <p className="mt-5 max-w-2xl text-lg leading-8 text-white/75">{site.areas}</p> : null}

            {call || chat ? (
              <div className="mt-9 hidden gap-3 sm:flex">
                {chat ? (
                  <a
                    href={chat}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-12 items-center gap-2 rounded-lg bg-brand-gold px-6 font-semibold text-brand-navy-deep! hover:bg-brand-gold-light"
                  >
                    <MessageCircle className="size-5" aria-hidden="true" /> WhatsApp
                  </a>
                ) : null}
                {call ? (
                  <a
                    href={call}
                    className="inline-flex h-12 items-center gap-2 rounded-lg border border-white/30 px-6 font-semibold hover:bg-white/10"
                  >
                    <Phone className="size-5" aria-hidden="true" /> Call
                  </a>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </header>

      <HomesAndEnquiry site={site} />

      {site.about ? (
        <section className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">About {site.name}</h2>
          <p className="mt-4 max-w-2xl whitespace-pre-line text-base leading-8 text-brand-navy/75">{site.about}</p>
        </section>
      ) : null}

      <footer className="border-t border-brand-navy/10">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-8 text-sm text-brand-navy/70 sm:px-8">
          <p className="font-semibold text-brand-navy">{site.name}</p>
          {site.rera_number ? <p>RERA agent registration: {site.rera_number}</p> : null}
          {site.email ? (
            <a href={`mailto:${site.email}`} className="w-fit hover:underline">
              {site.email}
            </a>
          ) : null}
          <p>Prices and availability can change. Please confirm with us before you decide.</p>
        </div>
      </footer>

      {call || chat ? (
        <nav
          aria-label="Contact"
          className="fixed inset-x-0 bottom-0 z-10 flex gap-2 border-t border-brand-navy/10 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:hidden"
        >
          {chat ? (
            <a
              href={chat}
              target="_blank"
              rel="noreferrer"
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-brand-gold font-semibold text-brand-navy-deep"
            >
              <MessageCircle className="size-5" aria-hidden="true" /> WhatsApp
            </a>
          ) : null}
          {call ? (
            <a
              href={call}
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-lg border border-brand-navy/20 font-semibold"
            >
              <Phone className="size-5" aria-hidden="true" /> Call
            </a>
          ) : null}
        </nav>
      ) : null}
    </div>
  )
}
