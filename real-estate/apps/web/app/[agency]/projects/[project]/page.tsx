import type { Metadata } from 'next'
import Link from 'next/link'

import { Building } from '@/components/site/building'
import { Facts } from '@/components/site/facts'
import { EnquiryForm } from '@/components/site/forms'
import { HomeCard } from '@/components/site/home-card'
import { Nearby } from '@/components/site/nearby'
import { CONCEPT, GUIDE, Sizes } from '@/components/site/new-project'
import { ProjectDrawing } from '@/components/site/skyline'
import { photoUrl } from '@/lib/photos/url'
import { pageOf } from '@/lib/links'
import { leaveSite, readSite } from '@/lib/site/read'
import { found, projectFacts } from '@/lib/site/seo'
import { cn } from '@/lib/utils'
import { handoverOf, homePlace, isNewProject, priceFrom, PROJECT_STATUS, whatsappNumber } from '@/lib/site/types'

type Props = { params: Promise<{ agency: string; project: string }> }

async function find(params: Props['params']) {
  const { agency, project: slug } = await params
  const site = await readSite(agency)
  const project = site?.projects.find((one) => one.slug === decodeURIComponent(slug))
  return site && project ? { site, project, homes: site.homes.filter((home) => home.project_id === project.id) } : null
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await find(params)
  if (!page) return {}
  const { site, project, homes } = page
  const place = [project.name, homePlace(project)].filter(Boolean).join(', ')
  return found(site, {
    inside: `/projects/${project.slug}`, title: `${place}: ${homes.length ? 'homes on offer' : 'sizes, prices'}${project.rera_number ? ' and RERA number' : ''}`, photo: project.photos.find((one) => !one.concept)?.id ?? homes.find((home) => home.photos.length)?.photos[0],
    description: !homes.length ? `${[...new Set(project.configurations.map((one) => one.name))].join(', ')} at ${place}${priceFrom(project) ? `, f${priceFrom(project)!.slice(1)}` : ''}. ${project.description ?? ''}` : `${homes.length === 1 ? '1 home' : `${homes.length} homes`} on offer at ${place}, from ${site.name}. ${project.description ?? ''}`,
  })
}

export default async function ProjectPage({ params }: Props) {
  const page = await find(params)
  if (!page) {
    const { agency, project } = await params
    return leaveSite(agency, `/projects/${project}`)
  }
  const { site, project, homes } = page
  const base = pageOf(site.slug)
  const photo = homes.find((home) => home.photos.length)?.photos[0]
  const [cover, ...pictures] = project.photos
  const handover = handoverOf(project)
  const fresh = isNewProject(project)
  const chat = site.whatsapp ? `https://wa.me/${whatsappNumber(site.whatsapp)}?text=${encodeURIComponent(`Hello, I would like to know more about ${project.name}.`)}` : null
  const facts = ([['Status', PROJECT_STATUS[project.status]], ['Handover', handover], ['Built by', project.developer], ['Towers', project.towers], ['Floors', project.floors], ['Homes', project.units], ['Land', project.land_area && `${(project.land_area / 43_560).toLocaleString('en-IN', { maximumFractionDigits: 1 })} acres`], ['RERA number', project.rera_number]] as [string, unknown][]).filter((one) => one[1]) as [string, string][]
  const highlights = (project.highlights ?? '').split('\n').map((one) => one.replace(/^[-*•\s]+/, '').trim()).filter(Boolean)
  const building = <Building base={base} project={project} homes={homes} />
  const heading = 'mb-6 text-3xl font-bold tracking-tight'

  return (
    <main className="mx-auto max-w-7xl px-5 py-6 sm:px-8 sm:pb-24">
      <Facts facts={projectFacts(site, project, homes)} />
      <p className="pb-4 text-sm"><Link href={`${base}#projects`} className="font-semibold text-brand-gold-dark hover:underline">All projects</Link></p>
      <div className="grid items-center gap-8 lg:grid-cols-2 lg:gap-16">
        <div>
          <h1 className="text-4xl font-bold tracking-[-0.035em] text-balance break-words sm:text-6xl">{project.name}</h1>
          {homePlace(project) ? <p className="mt-3 text-xl text-brand-navy/80">{homePlace(project)}</p> : null}
          {project.description ? <p className="mt-6 max-w-xl text-lg leading-8 whitespace-pre-line text-brand-navy/85">{project.description}</p> : null}
          {highlights.length ? <ul className="mt-5 max-w-xl list-disc space-y-1.5 pl-5 leading-7 marker:text-brand-gold-dark">{highlights.map((one) => <li key={one}>{one}</li>)}</ul> : null}
        </div>
        {cover ? (
          <figure>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photoUrl(cover.id)} alt={cover.concept ? `What ${project.name} could look like` : project.name} fetchPriority="high" className="aspect-[4/3] w-full rounded-2xl object-cover" />
            {cover.concept ? <figcaption className="mt-2 text-sm text-brand-navy/70">{CONCEPT}</figcaption> : null}
          </figure>
        /* eslint-disable-next-line @next/next/no-img-element */
        ) : photo ? <img src={photoUrl(photo)} alt={`A home on offer at ${project.name}`} className="aspect-[4/3] w-full rounded-2xl object-cover" /> : fresh && project.floors ? (
          <figure>
            <div className="relative flex h-80 items-end justify-center overflow-hidden rounded-2xl bg-[linear-gradient(#071d1a,#12403a_50%,#b0713f)] px-8 pt-8 sm:h-[28rem]"><ProjectDrawing project={project} className="h-full max-w-full" /></div>
            <figcaption className="mt-2 text-sm text-brand-navy/70">Drawn from the number of towers and floors, not from the builder’s design.</figcaption>
          </figure>
        ) : null}
      </div>
      <dl className="mt-10 grid grid-cols-2 gap-x-8 gap-y-5 border-y border-brand-navy/15 py-7 sm:grid-cols-4">{facts.map(([label, value]) => <div key={label}><dt className="text-sm text-brand-navy/70">{label}</dt><dd className="font-semibold break-words">{value}</dd></div>)}</dl>

      {pictures.length ? (
        <ul className="grid gap-6 pt-10 sm:grid-cols-2 sm:[&>li:only-child]:col-span-2">
          {pictures.map((one) => (
            <li key={one.id}>
              <figure>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photoUrl(one.id)} alt={one.concept ? '' : project.name} loading="lazy" className={cn('w-full rounded-2xl object-cover', pictures.length === 1 ? 'aspect-[4/3] sm:aspect-[21/9]' : 'aspect-[4/3]')} />
                {one.concept ? <figcaption className="mt-2 text-sm text-brand-navy/70">{CONCEPT}</figcaption> : null}
              </figure>
            </li>
          ))}
        </ul>
      ) : null}

      {fresh ? (
        <div className="grid gap-14 pt-14 lg:grid-cols-2 lg:gap-20">
          <section><h2 className={heading}>Sizes and prices</h2><Sizes project={project} /><p className="mt-4 leading-7 text-brand-navy/75">{GUIDE}</p></section>
          <section id="ask" className="scroll-mt-28 rounded-2xl bg-brand-ivory p-6 sm:p-8 md:scroll-mt-20">
            <h2 className="text-2xl font-bold tracking-tight">Ask for the price sheet or a visit</h2>
            <p className="mt-2 mb-5 leading-7 text-brand-navy/80">{site.name} calls you with today’s prices and the homes still open at {project.name}. Your number goes to {site.name} only.</p>
            <EnquiryForm slug={site.slug} name={site.name} project={project.name} />
            {chat ? <p className="mt-4 text-sm"><a href={chat} target="_blank" rel="noreferrer" className="font-semibold text-brand-gold-dark hover:underline">Or ask on WhatsApp</a></p> : null}
          </section>
        </div>
      ) : null}

      {homes.length ? <section className="pt-14"><h2 className={heading}>Which floors have a home on offer</h2>{building}</section> : null}
      {homes.length ? <section className="pt-14"><h2 className={heading}>Homes at {project.name}</h2><ul className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">{homes.map((home) => <li key={home.id}><HomeCard base={base} home={home} /></li>)}</ul></section> : null}
      <div className="grid gap-14 pt-16 lg:grid-cols-2 lg:gap-20">
        <section><h2 className={heading}>What is nearby</h2><Nearby project={project} /></section>
        {project.amenities.length ? <section><h2 className={heading}>In the building</h2><ul className="grid grid-cols-2 gap-x-8 gap-y-2.5 leading-7">{project.amenities.map((one) => <li key={one} className="border-b border-brand-navy/10 pb-2.5">{one}</li>)}</ul></section> : null}
      </div>
    </main>
  )
}
