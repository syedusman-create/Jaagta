import type { Metadata } from 'next'
import { MessageCircle } from 'lucide-react'
import { headers } from 'next/headers'
import Link from 'next/link'

import { Facts } from '@/components/site/facts'
import { HomeCard } from '@/components/site/home-card'
import { SearchForm } from '@/components/site/search-form'
import { pageOf } from '@/lib/links'
import { leaveSite, readSite } from '@/lib/site/read'
import { found, homesFacts, homesTitle } from '@/lib/site/seo'
import { areaPage, findHomes, homeFacts, homePrice, homeTitle, isRental, pricePerFoot, readSearch, siteAreas } from '@/lib/site/types'

type Props = { params: Promise<{ agency: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const site = await readSite((await params).agency)
  // Searches and saved lists are the same homes again, so they all point to the full list
  return site ? found(site, { inside: '/homes', title: homesTitle(site), description: `Every home ${site.name} has on offer now, with prices, photos and details.`, index: site.homes.length > 0 }) : {}
}

export default async function HomesPage({ params, searchParams }: Props) {
  const site = await readSite((await params).agency)
  if (!site) return leaveSite((await params).agency, '/homes')
  const search = readSearch(await searchParams)
  const base = pageOf(site.slug)
  const homes = findHomes(site.homes, search)
  const saved = search.ids.length > 0
  const areas = siteAreas(site)
  const byArea = areas.filter((one) => one.homes && areaPage(one.name))
  const guide = areas.find((one) => one.about && one.name.toLowerCase() === search.area.toLowerCase())
  const host = (await headers()).get('host') ?? ''
  const list = `https://${host}${base}/homes?ids=${homes.map((home) => home.id).join(',')}`
  const compare = saved && homes.length > 1 ? homes.slice(0, 6) : []

  return (
    <main className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-14">
      {homes.length === site.homes.length ? <Facts facts={homesFacts(site)} /> : null}
      <h1 className="text-4xl font-bold tracking-[-0.035em] text-balance sm:text-5xl">{saved ? 'Saved homes' : guide ? `Homes in ${guide.name}` : 'Homes on offer now'}</h1>
      {guide ? <p className="mt-4 max-w-2xl leading-7 whitespace-pre-line text-brand-navy/80">{guide.about}</p> : null}

      {saved ? (
        <div className="mt-6 flex flex-wrap items-center gap-3">
          {homes.length ? <a href={`https://wa.me/?text=${encodeURIComponent(`Homes from ${site.name}: ${list}`)}`} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center gap-2 rounded-lg bg-action px-5 font-semibold text-white! hover:bg-action-hover"><MessageCircle className="size-5" aria-hidden="true" />Send this list on WhatsApp</a> : null}
          <Link href={`${base}/homes`} className="inline-flex h-11 items-center rounded-lg border border-brand-navy/20 bg-white px-5 font-semibold">See all homes</Link>
        </div>
      ) : site.homes.length > 1 ? (
        <div className="mt-8 border-y border-brand-navy/12 py-5"><SearchForm key={JSON.stringify(search)} instant base={base} search={search} areas={areas.filter((one) => one.homes).map((one) => one.name)} both={site.homes.some(isRental) && site.homes.some((home) => !isRental(home))} /></div>
      ) : null}

      <p role="status" className="mt-6 font-semibold">{homes.length === 1 ? '1 home' : `${homes.length} homes`}{saved && homes.length < search.ids.length ? '. The others are no longer on offer.' : ''}</p>

      {compare.length ? (
        <div className="mt-4 overflow-x-auto rounded-xl border border-brand-navy/12 bg-white">
          <table className="w-full min-w-xl text-left text-sm">
            <caption className="sr-only">The saved homes side by side</caption>
            <tbody className="divide-y divide-brand-navy/10">
              {([['Home', (home) => <Link href={`${base}/homes/${home.id}`} className="font-semibold underline">{homeTitle(home)}, {home.project}</Link>], ['Price', (home) => <strong>{homePrice(home)}</strong>], ['Price a sq ft', (home) => pricePerFoot(home) ?? 'Not known'], ['Details', (home) => homeFacts(home).join(', ')], ['Area', (home) => home.locality ?? 'Not given']] as [string, (home: (typeof homes)[number]) => React.ReactNode][]).map(([label, value]) => (
                <tr key={label}><th scope="row" className="w-28 px-4 py-3 align-top font-normal text-brand-navy/70">{label}</th>{compare.map((home) => <td key={home.id} className="min-w-44 px-4 py-3 align-top leading-6">{value(home)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {homes.length ? (
        <ul className="mt-8 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">{homes.map((home) => <li key={home.id}><HomeCard base={base} home={home} /></li>)}</ul>
      ) : (
        <div className="mt-6 rounded-2xl bg-brand-ivory p-8"><p className="text-xl font-bold">{saved ? 'These homes are no longer on offer.' : 'Nothing matches right now.'}</p><p className="mt-2 max-w-xl leading-7 text-brand-navy/75">Try fewer choices, or tell us what you need and we call you when one comes up.</p><Link href={`${base}#enquiry`} className="mt-5 inline-flex h-11 items-center rounded-lg bg-action px-5 font-semibold text-white! hover:bg-action-hover">Tell us what you need</Link></div>
      )}
      {!saved && byArea.length ? <nav aria-label="Homes by area" className="mt-16 border-t border-brand-navy/12 pt-8"><h2 className="text-xl font-bold">Homes by area</h2><ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1">{byArea.map((one) => <li key={one.name}><Link href={`${base}${areaPage(one.name)}`} className="inline-block py-1.5 font-semibold text-brand-gold-dark hover:underline">{one.name}, {one.homes}</Link></li>)}</ul></nav> : null}
    </main>
  )
}
