import type { Metadata } from 'next'
import { ArrowRight, Building2, CalendarDays, FileText, House, KeyRound, MessageCircle, Phone, Search } from 'lucide-react'
import Link from 'next/link'

import { BuyingSteps } from '@/components/site/buying-steps'
import { CostCalculator } from '@/components/site/cost-calculator'
import { Facts } from '@/components/site/facts'
import { EnquiryForm } from '@/components/site/forms'
import { HomeCard } from '@/components/site/home-card'
import { GUIDE, NewProject } from '@/components/site/new-project'
import { ProjectSearch } from '@/components/site/project-search'
import { SearchForm } from '@/components/site/search-form'
import { photoUrl } from '@/lib/photos/url'
import { pageOf } from '@/lib/links'
import { inKarnataka } from '@/lib/site/costs'
import { leaveSite, readSite } from '@/lib/site/read'
import { cityOf, found, siteDescription, siteFacts, siteTitle } from '@/lib/site/seo'
import { areaPage, homePlace, homePrice, homeTitle, isNewProject, isRental, PROJECT_STATUS, projectAreas, siteAreas, usualPrice, whatsappNumber } from '@/lib/site/types'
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
  const picture = site.cover ?? cover?.photos[0] ?? null
  const phone = site.phone?.replace(/[^\d+]/g, '')
  const services = [
    ...(fresh.length ? [[Building2, 'New projects', 'Compare projects from different builders by size, price and handover date.', `${base}/projects`]] : []),
    ...(site.homes.length ? [[House, 'Homes on offer now', 'See photos, floor plans and prices, and ask for a visit.', `${base}/homes`]] : []),
    [Search, 'A home found for you', 'Tell us the area, the size and your budget. We look beyond this website too.', '#enquiry'],
    [CalendarDays, 'Visits', 'Say which day suits you. We call to fix the time and the place.', '#enquiry'],
    ...(fresh.length ? [[FileText, 'Today’s price sheet', 'Builders change their prices. Ask for the current sheet and the homes still open.', '#enquiry']] : []),
    ...(site.takes_owners ? [[KeyRound, 'Selling or letting', 'Put your home on this website and hear about every visit before it happens.', `${base}/sell`]] : []),
  ] as [typeof House, string, string, string][]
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
      <section className={cn('relative isolate flex flex-col overflow-hidden text-white', picture ? 'min-h-[min(42rem,82svh)] justify-end bg-brand-navy-deep' : 'bg-brand-navy')}>
        {picture ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photoUrl(picture)} alt="" fetchPriority="high" className="absolute inset-0 -z-10 size-full object-cover object-[72%_center]" />
            {/* Dark only where the words are: below them on a phone, to their left on a computer */}
            <div className="absolute inset-0 -z-10 bg-linear-to-t from-brand-navy-deep/95 via-brand-navy-deep/60 via-55% to-transparent sm:bg-linear-to-r sm:from-brand-navy-deep/85 sm:to-transparent sm:to-85%" />
          </>
        ) : null}
        <div className={cn(wrap, 'w-full', picture ? 'pt-32 pb-8 sm:pb-14' : 'pt-10 pb-10 sm:pt-16 sm:pb-12')}>
          <h1 className="max-w-4xl text-[2.6rem] leading-[1.04] font-bold tracking-[-0.04em] text-balance break-words text-white sm:text-7xl">{site.headline ?? `Find your next home with ${site.name}`}</h1>
          {site.areas ? <p className="mt-4 max-w-2xl text-lg leading-8 text-white/90">{site.areas}</p> : null}
          <div className="mt-7 flex flex-wrap gap-3">
            <a href="#enquiry" className="inline-flex h-13 items-center rounded-lg bg-brand-gold px-7 text-base font-semibold text-brand-navy-deep! transition-opacity hover:opacity-90">Enquire now</a>
            {fresh.length && site.homes.length ? <a href="#projects" className="inline-flex h-13 items-center rounded-lg border border-white/50 px-6 text-base font-semibold text-white! hover:bg-white/10">See the projects</a> : null}
          </div>
          {site.homes.length ? <div className="mt-8 rounded-2xl bg-white p-4 shadow-2xl sm:p-5"><SearchForm base={base} areas={areas.filter((one) => one.homes).map((one) => one.name)} both={both} /></div> : fresh.length ? <div className="mt-8 rounded-2xl bg-white p-4 shadow-2xl sm:p-5"><ProjectSearch base={base} areas={projectAreas(fresh)} /></div> : null}
          {site.cover ? (site.cover_concept ? <p className="mt-6 text-sm text-white/80">Computer-made picture</p> : null) : cover ? <p className="mt-4 text-sm text-white/80">In the picture: <Link href={`${base}/homes/${cover.id}`} className="font-semibold text-white underline underline-offset-4">{homeTitle(cover)}, {cover.project}, {homePrice(cover)}</Link></p> : null}
        </div>
      </section>

      {fresh.length ? (
        <section id="projects" className="scroll-mt-16">
          <div className={`${wrap} py-16 sm:py-24`}>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 className={heading}>{fresh.length > 1 ? 'Featured projects' : 'Featured project'}</h2>
              <Link href={`${base}/projects`} className={more}>All projects <ArrowRight className="size-4" aria-hidden="true" /></Link>
            </div>
            <p className="mt-3 max-w-2xl text-lg leading-8 text-brand-navy/75">{GUIDE}</p>
            <ul className={cn('mt-8 grid gap-6', fresh.length === 1 ? 'max-w-xl' : fresh.length === 2 || fresh.length === 4 ? 'md:grid-cols-2' : 'md:grid-cols-2 lg:grid-cols-3')}>
              {fresh.slice(0, 6).map((project) => <li key={project.id}><NewProject base={base} project={project} /></li>)}
            </ul>
            <div className="mt-10 flex flex-wrap items-center justify-between gap-x-10 gap-y-5 rounded-2xl bg-brand-ivory p-6 sm:p-8">
              <div><h3 className="text-xl font-bold tracking-tight sm:text-2xl">Looking for something else?</h3><p className="mt-1.5 max-w-xl leading-7 text-brand-navy/80">These are only some of the projects in the city. Tell us the area, the size and your budget, and we look for a home that fits.</p></div>
              <a href="#enquiry" className="inline-flex h-12 items-center rounded-lg bg-action px-6 font-semibold text-white! hover:bg-action-hover">Enquire now</a>
            </div>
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
        <section id={fresh.length ? undefined : 'projects'} className="scroll-mt-16 border-t border-brand-navy/10">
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

      <section id="services" className="scroll-mt-16 border-t border-brand-navy/10">
        <div className={`${wrap} py-16 sm:py-24`}>
          <h2 className={heading}>What we do for you</h2>
          <ul className="mt-10 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {services.map(([Icon, title, text, href]) => (
              <li key={title}><Link href={href} className="group block"><Icon className="size-8 text-brand-gold-dark" strokeWidth={1.6} aria-hidden="true" /><span className="mt-3 block text-xl font-bold tracking-tight group-hover:underline">{title}</span><span className="mt-1.5 block leading-7 text-brand-navy/80">{text}</span></Link></li>
            ))}
          </ul>
        </div>
      </section>

      {areas.some((one) => one.about) ? (
        <section id="areas" className="scroll-mt-16 bg-brand-ivory">
          <div className={`${wrap} py-16 sm:py-24`}>
            <h2 className={heading}>What the areas are like</h2>
            <ul className="mt-10 grid gap-x-12 gap-y-10 md:grid-cols-2">
              {areas.filter((one) => one.about).map((area) => {
                const near = fresh.filter((one) => one.locality?.toLowerCase() === area.name.toLowerCase()).length
                return <li key={area.name} className="border-t-2 border-brand-navy pt-5">
                  <h3 className="text-xl font-bold tracking-tight">{area.name}</h3>
                  <p className="mt-2 leading-7 whitespace-pre-line text-brand-navy/80">{area.about}</p>
                  {area.homes ? <Link href={`${base}${areaPage(area.name) ?? `/homes?area=${encodeURIComponent(area.name)}`}`} className={`${more} mt-4`}>{area.homes} home{area.homes === 1 ? '' : 's'} in {area.name} <ArrowRight className="size-4" aria-hidden="true" /></Link> : near ? <Link href={`${base}/projects?area=${encodeURIComponent(area.name)}`} className={`${more} mt-4`}>{near} project{near === 1 ? '' : 's'} in {area.name} <ArrowRight className="size-4" aria-hidden="true" /></Link> : null}
                </li>
              })}
            </ul>
          </div>
        </section>
      ) : null}

      <section id="buying" className="scroll-mt-16">
        <div className={`${wrap} py-16 sm:py-24`}>
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4"><h2 className={heading}>How buying a home works</h2><Link href={`${base}/buying-guide`} className={more}>Costs and papers <ArrowRight className="size-4" aria-hidden="true" /></Link></div>
          <BuyingSteps />
          <h2 className={cn(heading, 'mt-16 mb-8 sm:mt-24')}>What it could cost you</h2>
          <CostCalculator price={usualPrice(site)} karnataka={inKarnataka(cityOf([...site.homes, ...site.projects]))} />
        </div>
      </section>

      {site.about || facts.length ? (
        <section id="about" className="scroll-mt-16 border-t border-brand-navy/10">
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

      <section id="enquiry" className="scroll-mt-16 bg-brand-ivory">
        <div className={`${wrap} grid gap-10 py-16 sm:py-24 lg:grid-cols-2 lg:gap-20`}>
          <div>
            <h2 className={heading}>Tell us what you need</h2>
            <p className="mt-4 max-w-md text-lg leading-8 text-brand-navy/80">The area, the number of bedrooms and your budget are enough to start. Your name and number go to {site.name} only.</p>
            <ul className="mt-6 flex flex-wrap gap-3 *:*:inline-flex *:*:h-12 *:*:items-center *:*:gap-2 *:*:rounded-lg *:*:border *:*:border-brand-navy/25 *:*:bg-white *:*:px-5 *:*:font-semibold">
              {phone ? <li><a href={`tel:${phone}`} className="hover:border-brand-navy/60"><Phone className="size-5" aria-hidden="true" />{site.phone}</a></li> : null}
              {site.whatsapp ? <li><a href={`https://wa.me/${whatsappNumber(site.whatsapp)}`} target="_blank" rel="noreferrer" className="hover:border-brand-navy/60"><MessageCircle className="size-5" aria-hidden="true" />WhatsApp</a></li> : null}
              {site.instagram ? <li><a href={`https://www.instagram.com/${site.instagram}/`} target="_blank" rel="noreferrer" className="hover:border-brand-navy/60">Instagram</a></li> : null}
            </ul>
          </div>
          <EnquiryForm slug={site.slug} name={site.name} />
        </div>
      </section>
    </main>
  )
}
