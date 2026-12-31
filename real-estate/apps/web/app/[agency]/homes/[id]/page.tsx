import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { MessageCircle } from 'lucide-react'
import Link from 'next/link'

import { Building } from '@/components/site/building'
import { Facts } from '@/components/site/facts'
import { HomeForm } from '@/components/site/forms'
import { HomeCard } from '@/components/site/home-card'
import { HomeGallery } from '@/components/site/home-gallery'
import { Nearby } from '@/components/site/nearby'
import { SaveHome } from '@/components/site/saved'
import { ShareButton } from '@/components/site/share-button'
import { photoUrl } from '@/lib/photos/url'
import { pageOf } from '@/lib/links'
import { leaveSite, readSite } from '@/lib/site/read'
import { found, homeFactsFor, homeHeading } from '@/lib/site/seo'
import { floorName, formatPrice, homeFacts, homePlace, homePrice, homeTitle, isRental, pricePerFoot, PROJECT_STATUS, whatsappNumber, type SiteHome } from '@/lib/site/types'

type Props = { params: Promise<{ agency: string; id: string }> }

async function find(params: Props['params']) {
  const { agency, id } = await params
  const site = await readSite(agency)
  const home = site?.homes.find((one) => one.id === id)
  return site && home ? { site, home, project: site.projects.find((one) => one.id === home.project_id) } : null
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await find(params)
  if (!page) return {}
  const { site, home } = page
  return found(site, { inside: `/homes/${home.id}`, title: homeHeading(home), description: [homeFacts(home).slice(0, 5).join(', '), homePlace(home), `From ${site.name}`].filter(Boolean).join('. '), photo: home.photos[0] })
}

const month = (value: string) => new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(value))
const feet = (value: number) => `${value.toLocaleString('en-IN')} sq ft`

function details(home: SiteHome) {
  const rent = isRental(home)
  return ([
    ['Carpet area', home.carpet_area && feet(home.carpet_area)],
    ['Built-up area', home.builtup_area && feet(home.builtup_area)],
    ['Super built-up area', home.super_builtup_area && feet(home.super_builtup_area)],
    ['Balcony', home.balcony_area && feet(home.balcony_area)],
    ['Bedrooms', home.bedrooms],
    ['Bathrooms', home.bathrooms],
    ['Floor', home.floor !== null && floorName(home.floor)],
    ['Faces', home.facing && home.facing.charAt(0).toUpperCase() + home.facing.slice(1)],
    ['Parking', home.parking && `${home.parking} space${home.parking === 1 ? '' : 's'}`],
    ['Furnishing', home.furnishing && { unfurnished: 'Unfurnished', semi_furnished: 'Semi-furnished', fully_furnished: 'Fully furnished' }[home.furnishing]],
    ['Deposit', rent && home.deposit && formatPrice(home.deposit)],
    ['Maintenance', home.maintenance && `₹${home.maintenance.toLocaleString('en-IN')} a month`],
    ['Price a sq ft', pricePerFoot(home)?.replace(' a sq ft, on', ', on')],
    ['Available from', home.available_from && (new Date(home.available_from) > new Date() ? month(home.available_from) : 'Now')],
    ['Handover', !rent && home.possession_date && new Date(home.possession_date) > new Date() && month(home.possession_date)],
  ] as [string, unknown][]).filter((one) => one[1]) as [string, string | number][]
}

/** The next eight days in India, today first until the evening. */
function nextDays() {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Kolkata' }).format(new Date()))
  return Array.from({ length: 8 }, (_, index) => {
    const date = new Date(Date.now() + (index + (hour >= 17 ? 1 : 0)) * 86_400_000)
    const part = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-IN', { ...options, timeZone: 'Asia/Kolkata' }).format(date)
    return { value: new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(date), week: part({ weekday: 'short' }), day: part({ day: 'numeric', month: 'short' }) }
  })
}

export default async function HomePage({ params }: Props) {
  const page = await find(params)
  if (!page) {
    const { agency, id } = await params
    return leaveSite(agency, `/homes/${id}`)
  }
  const { site, home, project } = page
  const base = pageOf(site.slug)
  const title = `${homeTitle(home)} ${isRental(home) ? 'to rent' : 'for sale'}`
  const inProject = site.homes.filter((one) => one.project_id === home.project_id)
  const likeness = (one: SiteHome) => (isRental(one) === isRental(home) ? 4 : 0) + (one.bedrooms === home.bedrooms ? 2 : 0) + (one.locality && one.locality === home.locality ? 2 : 0)
  const similar = site.homes.filter((one) => one.id !== home.id).toSorted((a, b) => likeness(b) - likeness(a)).slice(0, 3)
  const host = (await headers()).get('host') ?? ''
  const chat = site.whatsapp ? `https://wa.me/${whatsappNumber(site.whatsapp)}?text=${encodeURIComponent(`Hello, I would like to know more about the ${homeTitle(home)} at ${home.project}, ${homePrice(home)}. https://${host}${base}/homes/${home.id}`)}` : null
  const part = 'border-t border-brand-navy/12 pt-10'
  const heading = 'mb-5 text-2xl font-bold tracking-tight sm:text-3xl'

  return (
    <main className="mx-auto max-w-7xl pb-16 sm:px-8 sm:pt-6 sm:pb-24">
      <Facts facts={homeFactsFor(site, home, project)} />
      <p className="px-5 py-3 text-sm sm:px-0 sm:pt-0 sm:pb-4"><Link href={`${base}/homes`} className="font-semibold text-brand-gold-dark hover:underline">All homes</Link></p>
      {home.photos.length ? <HomeGallery photos={home.photos} title={`${homeTitle(home)}, ${home.project}`} /> : null}

      <div className="mt-8 grid items-start gap-12 px-5 sm:px-0 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-16">
        <div className="min-w-0 space-y-10">
          <div>
            <p className="text-4xl font-bold tracking-[-0.035em] sm:text-5xl">{homePrice(home)}</p>
            <h1 className="mt-3 text-xl font-semibold sm:text-2xl">{title}</h1>
            <p className="mt-1 text-lg text-brand-navy/80">{project ? <Link href={`${base}/projects/${project.slug}`} className="underline underline-offset-4">{home.project}</Link> : home.project}{homePlace(home) ? `, ${homePlace(home)}` : ''}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              {chat ? <a href={chat} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center gap-2 rounded-lg border border-brand-navy/20 bg-white px-4 text-sm font-semibold hover:border-brand-navy/50"><MessageCircle className="size-4" aria-hidden="true" />Ask on WhatsApp</a> : null}
              <ShareButton title={`${title}, ${home.project}`} />
              <SaveHome base={base} id={home.id} title={title} className="border border-brand-navy/20 shadow-none" />
            </div>
          </div>
          {home.description ? <p className="max-w-2xl text-lg leading-8 whitespace-pre-line text-brand-navy/85">{home.description}</p> : null}
          <section className={part}><h2 className={heading}>The details</h2><dl className="grid grid-cols-2 gap-x-8 gap-y-5 sm:grid-cols-3">{details(home).map(([label, value]) => <div key={label}><dt className="text-sm text-brand-navy/70">{label}</dt><dd className="font-semibold">{value}</dd></div>)}</dl></section>
          {home.plans.length ? (
            <section className={part}>
              <h2 className={heading}>Floor plan</h2>
              <ul className="space-y-4">{home.plans.map((id, index) => <li key={id}><a href={photoUrl(id)} target="_blank" rel="noreferrer" className="block rounded-2xl border border-brand-navy/12 bg-white p-3 sm:p-6">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={photoUrl(id)} alt={`Floor plan${home.plans.length > 1 ? ` ${index + 1}` : ''} of the ${homeTitle(home)}. Opens larger`} loading="lazy" className="max-h-[40rem] w-full object-contain" /></a></li>)}</ul>
            </section>
          ) : null}
          {project ? <Building base={base} project={project} homes={inProject} current={home.id} /> : null}
          {project?.amenities.length ? <section className={part}><h2 className={heading}>In the building</h2><ul className="grid grid-cols-2 gap-x-8 gap-y-2.5 leading-7 sm:grid-cols-3">{project.amenities.map((one) => <li key={one} className="border-b border-brand-navy/10 pb-2.5">{one}</li>)}</ul></section> : null}
          {project ? <section className={part}><h2 className={heading}>What is nearby</h2><Nearby project={project} /></section> : null}
          {project ? (
            <section className={part}>
              <h2 className={heading}>About {project.name}</h2>
              {project.description ? <p className="mb-4 max-w-2xl leading-7 whitespace-pre-line text-brand-navy/85">{project.description}</p> : null}
              <p className="leading-7 break-words text-brand-navy/80">{PROJECT_STATUS[project.status]}.{project.developer ? ` Built by ${project.developer}.` : ''}{project.rera_number ? ` RERA ${project.rera_number}.` : ''}</p>
              <Link href={`${base}/projects/${project.slug}`} className="mt-4 inline-block font-semibold text-brand-gold-dark hover:underline">See the project</Link>
            </section>
          ) : null}
        </div>
        <aside id="visit" className="scroll-mt-28 md:scroll-mt-20 rounded-2xl border border-brand-navy/12 bg-brand-ivory p-5 sm:p-6 lg:sticky lg:top-20"><HomeForm slug={site.slug} name={site.name} listing={home.id} days={nextDays()} /></aside>
      </div>

      {similar.length ? (
        <section className="mt-16 border-t border-brand-navy/12 px-5 pt-12 sm:mt-24 sm:px-0">
          <h2 className="text-3xl font-bold tracking-tight">Other homes to look at</h2>
          <ul className="mt-8 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">{similar.map((one) => <li key={one.id}><HomeCard base={base} home={one} /></li>)}</ul>
        </section>
      ) : null}
    </main>
  )
}
