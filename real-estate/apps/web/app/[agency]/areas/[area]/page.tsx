import type { Metadata } from 'next'
import Link from 'next/link'

import { Facts } from '@/components/site/facts'
import { HomeCard } from '@/components/site/home-card'
import { pageOf } from '@/lib/links'
import { leaveSite, readSite } from '@/lib/site/read'
import { areaFacts, areaHeading, areaTitle, found } from '@/lib/site/seo'
import { areaPage, homePrice, homeTitle, siteAreas, worthFinding } from '@/lib/site/types'

type Props = { params: Promise<{ agency: string; area: string }> }

async function find(params: Props['params']) {
  const { agency, area: slug } = await params
  const site = await readSite(agency)
  const area = site && siteAreas(site).find((one) => areaPage(one.name) === `/areas/${slug}`)
  return site && area ? { site, area, homes: site.homes.filter((home) => home.locality?.toLowerCase() === area.name.toLowerCase()) } : null
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await find(params)
  if (!page) return {}
  const { site, area, homes } = page
  const now = homes.slice(0, 3).map((home) => `${homeTitle(home)}, ${homePrice(home)}`).join('. ')
  return found(site, {
    inside: areaPage(area.name)!, title: areaTitle(site, area, homes), index: worthFinding(area), photo: homes.find((home) => home.photos.length)?.photos[0],
    description: homes.length ? `${homes.length} on offer from ${site.name}. ${now}.` : area.about,
  })
}

export default async function AreaPage({ params }: Props) {
  const page = await find(params)
  if (!page) {
    const { agency, area } = await params
    return leaveSite(agency, `/areas/${area}`)
  }
  const { site, area, homes } = page
  const base = pageOf(site.slug)
  const projects = site.projects.filter((one) => one.locality?.toLowerCase() === area.name.toLowerCase())
  const others = siteAreas(site).filter((one) => one.name !== area.name && worthFinding(one) && areaPage(one.name))
  const heading = 'text-3xl font-bold tracking-tight'

  return (
    <main className="mx-auto max-w-7xl px-5 py-6 sm:px-8 sm:pb-24">
      <Facts facts={areaFacts(site, area, homes, areaPage(area.name)!)} />
      <p className="pb-4 text-sm"><Link href={`${base}/homes`} className="font-semibold text-brand-gold-dark hover:underline">All homes</Link></p>
      <h1 className="text-4xl font-bold tracking-[-0.035em] text-balance break-words sm:text-6xl">{areaHeading(area, homes)}</h1>
      {area.about ? <p className="mt-6 max-w-2xl text-lg leading-8 whitespace-pre-line text-brand-navy/85">{area.about}</p> : null}

      {homes.length ? (
        <section className="pt-12"><h2 className={heading}>{homes.length === 1 ? '1 home' : `${homes.length} homes`} on offer now</h2><ul className="mt-8 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">{homes.map((home) => <li key={home.id}><HomeCard base={base} home={home} /></li>)}</ul></section>
      ) : null}
      {projects.length ? <section className="pt-16"><h2 className={heading}>Projects in {area.name}</h2><ul className="mt-6 border-t border-brand-navy/15">{projects.map((one) => <li key={one.id} className="border-b border-brand-navy/15"><Link href={`${base}/projects/${one.slug}`} className="block py-4 text-lg font-semibold hover:underline">{one.name}</Link></li>)}</ul></section> : null}

      <div className="mt-16 rounded-2xl bg-brand-ivory p-6 sm:p-8"><h2 className="text-2xl font-bold tracking-tight">Looking for something else in {area.name}?</h2><p className="mt-2 max-w-xl leading-7 text-brand-navy/80">Tell us what you need and your budget. We call you when a home fits.</p><Link href={`${base}#enquiry`} className="mt-5 inline-flex h-11 items-center rounded-lg bg-action px-5 font-semibold text-white! hover:bg-action-hover">Tell us what you need</Link></div>
      {others.length ? <nav aria-label="Other areas" className="pt-12"><h2 className="text-xl font-bold">Other areas</h2><ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1">{others.map((one) => <li key={one.name}><Link href={`${base}${areaPage(one.name)}`} className="inline-block py-1.5 font-semibold text-brand-gold-dark hover:underline">{one.name}</Link></li>)}</ul></nav> : null}
    </main>
  )
}
