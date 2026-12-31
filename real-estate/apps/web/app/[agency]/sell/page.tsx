import type { Metadata } from 'next'

import { OwnerForm } from '@/components/site/forms'
import { photoUrl } from '@/lib/photos/url'
import { leaveSite, readSite } from '@/lib/site/read'
import { found } from '@/lib/site/seo'
import { siteAreas } from '@/lib/site/types'

type Props = { params: Promise<{ agency: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const site = await readSite((await params).agency)
  if (!site?.takes_owners) return {}
  const areas = siteAreas(site).slice(0, 2).map((one) => one.name).join(' and ')
  return found(site, { inside: '/sell', title: `Sell or let your home${areas ? ` in ${areas}` : ''} | ${site.name}`, description: `Tell ${site.name} about your home${areas ? ` in ${areas}` : ''} and get a call about the price and the next step. Your flat number is never shown.` })
}

export default async function SellPage({ params }: Props) {
  const site = await readSite((await params).agency)
  if (!site?.takes_owners) return leaveSite((await params).agency, '/sell')
  const agent = site.agent_name ?? site.name
  return (
    <main className="mx-auto grid max-w-7xl items-start gap-12 px-5 py-12 sm:px-8 sm:py-20 lg:grid-cols-2 lg:gap-20">
      <div>
        <h1 className="text-4xl font-bold tracking-[-0.035em] text-balance sm:text-6xl">Sell or let your home</h1>
        <p className="mt-5 max-w-lg text-lg leading-8 text-brand-navy/80">Tell us what you have, and {agent} calls you to talk about the price and the next step.</p>
        <ol className="mt-10 max-w-lg space-y-6">
          {[['A call', `${agent} asks about the home, your papers and when you want to move.`], ['A page of its own', 'Your home gets its own page here, with photos, the floor plan and what is nearby. Your flat number is never shown.'], ['Visits you agree to', 'Buyers ask for a day. You hear about it before anyone comes.']].map(([title, text], index) => (
            <li key={title} className="grid grid-cols-[2.25rem_1fr] gap-3"><span className="text-2xl font-bold text-brand-gold-dark">{index + 1}</span><span><span className="block text-lg font-semibold">{title}</span><span className="block leading-7 text-brand-navy/80">{text}</span></span></li>
          ))}
        </ol>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {site.portrait ? <p className="mt-10 flex items-center gap-4"><img src={photoUrl(site.portrait, 'small')} alt="" className="size-16 rounded-full object-cover object-top" /><span><span className="block font-semibold">{agent}</span>{site.phone ? <a href={`tel:${site.phone.replace(/[^\d+]/g, '')}`} className="underline">{site.phone}</a> : null}</span></p> : null}
      </div>
      <div className="rounded-2xl border border-brand-navy/12 bg-brand-ivory p-5 sm:p-8"><OwnerForm slug={site.slug} name={site.name} areas={siteAreas(site).map((one) => one.name)} /><p className="mt-3 text-sm leading-6 text-brand-navy/70">Your name and number go to {site.name} only.</p></div>
    </main>
  )
}
