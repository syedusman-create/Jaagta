import { ArrowRight } from 'lucide-react'
import Link from 'next/link'

import { photoUrl } from '@/lib/photos/url'
import { formatPrice, handoverOf, homePlace, metroOf, priceFrom, sizeOf, type SiteProject } from '@/lib/site/types'

export const GUIDE = 'Guide prices, before taxes and charges. The builder sets the final price.'

export const CONCEPT = 'Computer-made picture, not the builder’s design.'

export function Sizes({ project }: { project: SiteProject }) {
  return (
    <ul className="divide-y divide-brand-navy/12 border-y border-brand-navy/12">
      {project.configurations.map((one) => (
        <li key={one.id} className="flex items-baseline justify-between gap-4 py-3">
          <span><span className="block font-semibold">{one.name}</span><span className="block text-sm text-brand-navy/75">{sizeOf(one)}</span></span>
          <span className="shrink-0 font-semibold tabular-nums">{one.price ? formatPrice(one.price) : 'On request'}</span>
        </li>
      ))}
    </ul>
  )
}

/** One new project beside others, with the same facts in the same order so that buyers can compare. */
export function NewProject({ base, project }: { base: string; project: SiteProject }) {
  const metro = metroOf(project)
  const cover = project.photos[0]
  const facts = ([['Metro', metro && `${metro.name}, ${metro.distance}`], ['Homes', project.units && `${project.units.toLocaleString('en-IN')} in ${project.towers === 1 ? 'one tower' : project.towers ? `${project.towers} towers` : 'all'}`], ['Handover', handoverOf(project)], ['RERA number', project.rera_number]] as [string, string | null][]).filter((one) => one[1])
  return (
    <article className="group relative flex h-full flex-col">
      {cover ? (
        <figure className="mb-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photoUrl(cover.id, 'small')} alt={cover.concept ? '' : project.name} loading="lazy" className="aspect-[4/3] w-full rounded-xl object-cover" />
          {cover.concept ? <figcaption className="mt-1.5 text-sm text-brand-navy/70">{CONCEPT}</figcaption> : null}
        </figure>
      ) : null}
      <p className="text-3xl font-bold tracking-tight">{priceFrom(project) ?? 'Price on request'}</p>
      <h3 className="mt-1 text-xl font-bold"><Link href={`${base}/projects/${project.slug}`} className="after:absolute after:inset-0 group-hover:underline">{project.name}</Link></h3>
      <p className="mb-5 text-brand-navy/75">{[homePlace(project), project.developer && `by ${project.developer}`].filter(Boolean).join(', ')}</p>
      <Sizes project={project} />
      <dl className="mt-5 grid gap-3 text-sm">{facts.map(([label, value]) => <div key={label} className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3"><dt className="text-brand-navy/70">{label}</dt><dd className="font-semibold break-words">{value}</dd></div>)}</dl>
      <p className="mt-auto inline-flex items-center gap-2 pt-6 font-semibold text-brand-gold-dark">See the project <ArrowRight className="size-4 transition-transform group-hover:translate-x-1 motion-reduce:transition-none" aria-hidden="true" /></p>
    </article>
  )
}
