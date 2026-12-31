import type { Metadata } from 'next'
import { ArrowRight, MessageCircle } from 'lucide-react'
import Link from 'next/link'

import { Facts } from '@/components/site/facts'
import { EnquiryForm } from '@/components/site/forms'
import { HomeCard } from '@/components/site/home-card'
import { GUIDE, NewProject } from '@/components/site/new-project'
import { SearchForm } from '@/components/site/search-form'
import { canDraw, Skyline } from '@/components/site/skyline'
import { photoUrl } from '@/lib/photos/url'
import { pageOf } from '@/lib/links'
import { leaveSite, readSite } from '@/lib/site/read'
import { found, siteDescription, siteFacts, siteTitle } from '@/lib/site/seo'
import { areaPage, homePlace, homePrice, homeTitle, isNewProject, isRental, PROJECT_STATUS, siteAreas, whatsappNumber } from '@/lib/site/types'
import { cn } from '@/lib/utils'

type Props = { params: Promise<{ agency: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const site = await readSite((await params).agency)
  if (!site) return {}
  return found(site, { title: siteTitle(site), description: siteDescription(site) })
}

const wrap = 'mx-auto max-w-7xl px-5 sm:px-8'
const heading = 'text-3xl font-bold tracking-[-0.03em] text-balance sm:text-[2.6rem] sm:leading-[1.1]'
const more = 'inline-flex items-center gap-2 font-semibold text-brand-gold-dark hover:underline'

export default async function AgencySitePage({ params }: Props) {
  const site = await readSite((await params).agency)
  if (!site) return leaveSite((await params).agency)
  const base = pageOf(site.slug)
  const areas = siteAreas(site)
  const both = site.homes.some(isRental) && site.homes.some((home) => !isRental(home))
  const cover = site.homes.find((home) => home.photos.length)
  const shown = site.homes.slice(0, 5)
  const fresh = site.projects.filter(isNewProject)
  const others = site.projects.filter((one) => !isNewProject(one))
  const drawn = canDraw(fresh)
  const agent = site.agent_name ?? site.name
  const years = site.agent_since ? new Date().getFullYear() - site.agent_since : 0
  const facts = [['Working here since', site.agent_since ? `${site.agent_since}${years > 1 ? `, ${years} years` : ''}` : ''], ['Speaks', site.languages], ['RERA registration', site.rera_number], ['Office', site.office_address]].filter((one): one is [string, string] => Boolean(one[1]))
  const questions = [
    ...site.questions,
    ...(site.homes.length ? [{ question: 'How do I visit a home?', answer: `Open the home, choose a day and a time of day, and leave your number. ${site.name} calls you to confirm the exact time.` }] : []),
    { question: 'Can you look for a home that isn’t on this website?', answer: 'Yes. Leave your number below and say what you need: the area, the number of bedrooms and your budget.' },
    ...(fresh.length ? [{ question: 'Are the prices final?', answer: `No. They are guide prices, before taxes and charges, and builders change them. Ask ${site.name} for today’s price sheet before you decide.` }] : []),
    ...(site.projects.some((one) => one.rera_number) ? [{ question: 'How do I check a project?', answer: 'Look up its RERA number, shown on the project’s page, on the RERA website of your state. It lists the approvals, the plans and the date the builder promised.' }] : []),
  ]

  return (
    <main>
      <Facts facts={siteFacts(site)} />
      <section className={cn('relative isolate flex flex-col overflow-hidden text-white', drawn ? 'justify-between bg-[linear-gradient(#071d1a,#12403a_55%,#4f5a45)]' : 'min-h-[min(46rem,86svh)] justify-end bg-brand-navy')}>
        {cover && !drawn ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photoUrl(cover.photos[0]!)} alt="" fetchPriority="high" className="absolute inset-0 -z-10 size-full object-cover" />
            <div className="absolute inset-0 -z-10 bg-linear-to-t from-brand-navy-deep via-brand-navy-deep/55 to-brand-navy-deep/10" />
          </>
        ) : null}
        <div className={cn(wrap, 'w-full', drawn ? 'pt-10 pb-10 sm:pt-16 sm:pb-12' : 'pt-32 pb-6 sm:pb-10')}>
          <h1 className="max-w-4xl text-[2.6rem] leading-[1.04] font-bold tracking-[-0.04em] text-balance break-words text-white sm:text-7xl">{site.headline ?? `Find your next home with ${site.name}`}</h1>
          {site.areas ? <p className="mt-4 max-w-2xl text-lg leading-8 text-white/85">{site.areas}</p> : null}
          {site.homes.length ? <div className="mt-8 rounded-2xl bg-white p-4 shadow-2xl sm:p-5"><SearchForm base={base} areas={areas.filter((one) => one.homes).map((one) => one.name)} both={both} /></div> : null}
          {cover && !drawn ? <p className="mt-4 text-sm text-white/80">In the picture: <Link href={`${base}/homes/${cover.id}`} className="font-semibold text-white underline underline-offset-4">{homeTitle(cover)}, {cover.project}, {homePrice(cover)}</Link></p> : null}
        </div>
        {drawn ? <Skyline base={base} projects={fresh} /> : null}
      </section>

      {fresh.length ? (
        <section id="projects" className="scroll-mt-28 md:scroll-mt-16">
          <div className={`${wrap} py-16 sm:py-24`}>
            <h2 className={heading}>{fresh.length > 1 ? 'Compare the new projects' : 'The new project'}</h2>
            <p className="mt-4 max-w-2xl text-lg leading-8 text-brand-navy/75">{GUIDE}{drawn ? ' The buildings above are drawn from the number of towers and floors, not from the builder’s design.' : ''}</p>
            <ul className={cn('mt-10 grid gap-x-10 gap-y-14', fresh.length === 1 ? 'max-w-xl' : fresh.length === 2 || fresh.length === 4 ? 'md:grid-cols-2' : 'md:grid-cols-2 lg:grid-cols-3')}>
              {fresh.map((project) => <li key={project.id} className="border-t-2 border-brand-navy pt-6"><NewProject base={base} project={project} /></li>)}
            </ul>
          </div>
        </section>
      ) : null}

      {shown.length ? (
        <section className={`${wrap} py-16 sm:py-24`}>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className={heading}>Homes on offer now</h2>
            <Link href={`${base}/homes`} className={more}>{site.homes.length > 1 ? `See all ${site.homes.length}` : 'See the home'} <ArrowRight className="size-4" aria-hidden="true" /></Link>
          </div>
          <ul className="mt-10 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-6">
            {shown.map((home, index) => {
              // Two large ones, then a row of three. With fewer homes, a row that fills up.
              const wide = shown.length === 5 ? index < 2 : shown.length !== 3
              return <li key={home.id} className={wide ? 'lg:col-span-3' : 'lg:col-span-2'}><HomeCard base={base} home={home} large={wide} /></li>
            })}
          </ul>
        </section>
      ) : fresh.length ? null : (
        <section className={`${wrap} pt-16 sm:pt-24`}><h2 className={heading}>No homes are listed here right now</h2><p className="mt-4 max-w-xl text-lg leading-8 text-brand-navy/75">Leave your number below and say what you are looking for. We call you when one fits.</p></section>
      )}

      {others.length ? (
        <section id={fresh.length ? undefined : 'projects'} className="scroll-mt-28 md:scroll-mt-16 border-t border-brand-navy/10">
          <div className={`${wrap} grid gap-10 py-16 sm:py-24 lg:grid-cols-[1fr_2fr] lg:gap-16`}>
            <div><h2 className={heading}>By project</h2><p className="mt-4 max-w-sm leading-7 text-brand-navy/75">See which floors have a home on offer, what is nearby, and the RERA number to check.</p></div>
            <ul className="border-t border-brand-navy/15">
              {others.map((project) => {
                const homes = site.homes.filter((home) => home.project_id === project.id)
                const photo = homes.find((home) => home.photos.length)?.photos[0]
                return (
                  <li key={project.id} className="border-b border-brand-navy/15">
                    <Link href={`${base}/projects/${project.slug}`} className="group flex items-center gap-5 py-5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {photo ? <img src={photoUrl(photo, 'small')} alt="" loading="lazy" className="size-20 shrink-0 rounded-lg object-cover sm:h-24 sm:w-32" /> : null}
                      <span className="min-w-0 flex-1"><span className="block text-xl font-bold tracking-tight group-hover:underline sm:text-2xl">{project.name}</span><span className="block leading-7 text-brand-navy/75">{[homePlace(project), PROJECT_STATUS[project.status]].filter(Boolean).join('. ')}</span></span>
                      <span className="hidden shrink-0 font-semibold sm:block">{homes.length} home{homes.length === 1 ? '' : 's'}</span>
                      <ArrowRight className="size-5 shrink-0 text-brand-gold-dark transition-transform group-hover:translate-x-1" aria-hidden="true" />
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        </section>
      ) : null}

      {areas.some((one) => one.about) ? (
        <section id="areas" className="scroll-mt-28 md:scroll-mt-16 bg-brand-ivory">
          <div className={`${wrap} py-16 sm:py-24`}>
            <h2 className={heading}>What the areas are like</h2>
            <ul className="mt-10 grid gap-x-12 gap-y-10 md:grid-cols-2">
              {areas.filter((one) => one.about).map((area) => (
                <li key={area.name} className="border-t-2 border-brand-navy pt-5">
                  <h3 className="text-xl font-bold tracking-tight">{area.name}</h3>
                  <p className="mt-2 leading-7 whitespace-pre-line text-brand-navy/80">{area.about}</p>
                  {area.homes ? <Link href={`${base}${areaPage(area.name) ?? `/homes?area=${encodeURIComponent(area.name)}`}`} className={`${more} mt-4`}>{area.homes} home{area.homes === 1 ? '' : 's'} in {area.name} <ArrowRight className="size-4" aria-hidden="true" /></Link> : null}
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {site.about || facts.length ? (
        <section id="about" className="scroll-mt-28 md:scroll-mt-16">
          <div className={cn(wrap, 'grid items-start gap-10 py-16 sm:py-24 lg:gap-20', site.portrait && 'md:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]')}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {site.portrait ? <img src={photoUrl(site.portrait)} alt={agent} loading="lazy" className="aspect-[4/5] w-full rounded-2xl object-cover object-top" /> : null}
            <div>
              <h2 className={heading}>{site.agent_name ? `You deal with ${site.agent_name}` : `About ${site.name}`}</h2>
              {site.about ? <p className="mt-6 max-w-2xl text-lg leading-8 whitespace-pre-line text-brand-navy/85">{site.about}</p> : null}
              {facts.length ? <dl className="mt-8 grid max-w-2xl gap-x-10 gap-y-5 border-t border-brand-navy/15 pt-6 sm:grid-cols-2">{facts.map(([label, value]) => <div key={label}><dt className="text-sm text-brand-navy/70">{label}</dt><dd className="font-semibold break-words whitespace-pre-line">{value}</dd></div>)}</dl> : null}
            </div>
          </div>
        </section>
      ) : null}

      {site.takes_owners ? (
        <section className="bg-brand-gold">
          <div className={`${wrap} flex flex-wrap items-center justify-between gap-x-10 gap-y-6 py-12 sm:py-16`}>
            <div><h2 className="text-3xl font-bold tracking-[-0.03em] text-brand-navy-deep sm:text-4xl">Selling or letting a home?</h2><p className="mt-2 max-w-xl text-lg leading-8 text-brand-navy-deep/85">Tell us about it, and {agent} calls you.</p></div>
            <Link href={`${base}/sell`} className="inline-flex h-13 items-center rounded-lg bg-brand-navy px-7 text-base font-semibold text-white! hover:bg-brand-navy-soft">Tell us about your home</Link>
          </div>
        </section>
      ) : null}

      <section className={`${wrap} grid gap-10 py-16 sm:py-24 lg:grid-cols-[1fr_2fr] lg:gap-16`}>
        <h2 className={heading}>Questions people ask</h2>
        <div className="divide-y divide-brand-navy/15 border-y border-brand-navy/15">
          {questions.map((one) => (
            <details key={one.question} className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-lg font-semibold [&::-webkit-details-marker]:hidden">{one.question}<span aria-hidden="true" className="text-2xl leading-none font-normal text-brand-gold-dark transition-transform group-open:rotate-45">+</span></summary>
              <p className="max-w-2xl pb-6 leading-7 whitespace-pre-line text-brand-navy/80">{one.answer}</p>
            </details>
          ))}
        </div>
      </section>

      <section id="enquiry" className="scroll-mt-28 md:scroll-mt-16 bg-brand-ivory">
        <div className={`${wrap} grid gap-10 py-16 sm:py-24 lg:grid-cols-2 lg:gap-20`}>
          <div>
            <h2 className={heading}>Tell us what you need</h2>
            <p className="mt-4 max-w-md text-lg leading-8 text-brand-navy/80">The area, the number of bedrooms and your budget are enough to start. Your name and number go to {site.name} only.</p>
            {site.whatsapp ? <a href={`https://wa.me/${whatsappNumber(site.whatsapp)}`} target="_blank" rel="noreferrer" className="mt-6 inline-flex h-12 items-center gap-2 rounded-lg border border-brand-navy/25 bg-white px-5 font-semibold hover:border-brand-navy/60"><MessageCircle className="size-5" aria-hidden="true" />Write on WhatsApp</a> : null}
          </div>
          <EnquiryForm slug={site.slug} name={site.name} />
        </div>
      </section>
    </main>
  )
}
