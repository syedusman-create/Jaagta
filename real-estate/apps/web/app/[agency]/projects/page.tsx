import type { Metadata } from 'next'
import Link from 'next/link'

import { Facts } from '@/components/site/facts'
import { GUIDE, NewProject } from '@/components/site/new-project'
import { ProjectSearch } from '@/components/site/project-search'
import { pageOf } from '@/lib/links'
import { leaveSite, readSite } from '@/lib/site/read'
import { cityOf, found, pageFacts } from '@/lib/site/seo'
import { findProjects, homePlace, isNewProject, PROJECT_STATUS, projectAreas, readSearch } from '@/lib/site/types'

type Props = { params: Promise<{ agency: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const site = await readSite((await params).agency)
  if (!site?.projects.length) return {}
  const city = cityOf(site.projects)
  return found(site, { inside: '/projects', title: `Projects${city ? ` in ${city}` : ''} | ${site.name}`, description: `${site.projects.slice(0, 4).map((one) => one.name).join(', ')}: sizes, guide prices, handover dates and RERA numbers from ${site.name}.` })
}

export default async function ProjectsPage({ params, searchParams }: Props) {
  const { agency } = await params
  const site = await readSite(agency)
  if (!site?.projects.length) return leaveSite(agency, '/projects')
  const base = pageOf(site.slug)
  const { area, bhk, budget } = readSearch(await searchParams)
  const fresh = site.projects.filter(isNewProject)
  const others = site.projects.filter((one) => !isNewProject(one))
  const shown = findProjects(fresh, { area, bhk, budget })
  const searched = Boolean(area || bhk || budget)
  const city = cityOf(site.projects)

  return (
    <main className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-16">
      <Facts facts={pageFacts(site, 'Projects', '/projects')} />
      <h1 className="text-4xl font-bold tracking-[-0.035em] text-balance sm:text-6xl">Projects{city ? ` in ${city}` : ''}</h1>
      {fresh.length ? (
        <>
          <p className="mt-4 max-w-2xl text-lg leading-8 text-brand-navy/80">{GUIDE}</p>
          <div className="mt-8 rounded-2xl bg-brand-ivory p-4 sm:p-5"><ProjectSearch base={base} areas={projectAreas(fresh)} search={{ area, bhk, budget }} /></div>
          <p role="status" className="mt-8 font-semibold">{shown.length === 1 ? '1 project' : `${shown.length} projects`}{searched ? <> {shown.length === 1 ? 'fits' : 'fit'} your search. <Link href={`${base}/projects`} className="text-brand-gold-dark underline underline-offset-4">Show all</Link></> : null}</p>
          {shown.length ? <ul className="mt-5 grid gap-6 md:grid-cols-2 lg:grid-cols-3">{shown.map((project) => <li key={project.id}><NewProject base={base} project={project} /></li>)}</ul> : null}
        </>
      ) : null}
      {others.length ? (
        <section className="pt-14">
          {fresh.length ? <h2 className="text-3xl font-bold tracking-tight">Projects with a home on offer</h2> : null}
          <ul className="mt-6 border-t border-brand-navy/15">{others.map((one) => <li key={one.id} className="border-b border-brand-navy/15"><Link href={`${base}/projects/${one.slug}`} className="group block py-5"><span className="block text-xl font-bold tracking-tight group-hover:underline">{one.name}</span><span className="block leading-7 text-brand-navy/75">{[homePlace(one), PROJECT_STATUS[one.status]].filter(Boolean).join('. ')}</span></Link></li>)}</ul>
        </section>
      ) : null}
      <div className="mt-14 flex flex-wrap items-center justify-between gap-x-10 gap-y-5 rounded-2xl bg-brand-ivory p-6 sm:p-8">
        <div><h2 className="text-xl font-bold tracking-tight sm:text-2xl">{searched && !shown.length ? 'Let us look for you' : 'Looking for something else?'}</h2><p className="mt-1.5 max-w-xl leading-7 text-brand-navy/80">These are only some of the projects in the city. Tell us the area, the size and your budget, and we look for a home that fits.</p></div>
        <Link href={`${base}#enquiry`} className="inline-flex h-12 items-center rounded-lg bg-action px-6 font-semibold text-white! hover:bg-action-hover">Enquire now</Link>
      </div>
    </main>
  )
}
