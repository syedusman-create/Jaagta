import Link from 'next/link'

import { photoUrl } from '@/lib/photos/url'
import { bedroomsOf, formatPrice, handoverOf, homePlace, metroOf, priceFrom, PROJECT_STATUS, sizeOf, sizesOf, type SiteProject } from '@/lib/site/types'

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
  const facts = ([['Homes', bedroomsOf(project)], ['Sizes', sizesOf(project)], ['Handover', handoverOf(project)], ['Metro', metro && `${metro.name}, ${metro.distance}`]] as [string, string | null][]).filter((one) => one[1])
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-brand-navy/15 bg-white transition-shadow hover:shadow-lg">
      {cover ? (
        <figure>
          <div className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photoUrl(cover.id, 'small')} alt={cover.concept ? '' : project.name} loading="lazy" className="aspect-[4/3] w-full object-cover" />
            <span className="absolute top-3 left-3 rounded-md bg-white px-2.5 py-1 text-sm font-semibold">{PROJECT_STATUS[project.status]}</span>
          </div>
          {cover.concept ? <figcaption className="px-5 pt-2 text-sm text-brand-navy/70">{CONCEPT}</figcaption> : null}
        </figure>
      ) : null}
      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-xl font-bold tracking-tight"><Link href={`${base}/projects/${project.slug}`} className="after:absolute after:inset-0 group-hover:underline">{project.name}</Link></h3>
        <p className="mt-0.5 text-brand-navy/75">{[homePlace(project), project.developer && `by ${project.developer}`].filter(Boolean).join(', ')}</p>
        <p className="mt-3 text-2xl font-bold tracking-tight">{priceFrom(project) ?? 'Price on request'}</p>
        <dl className="mt-4 mb-6 grid gap-2 border-t border-brand-navy/12 pt-4">{facts.map(([label, value]) => <div key={label} className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-3"><dt className="text-brand-navy/70">{label}</dt><dd className="font-semibold break-words">{value}</dd></div>)}</dl>
        <div className="mt-auto grid grid-cols-2 gap-3 text-center font-semibold">
          <span className="flex h-11 items-center justify-center rounded-lg border border-brand-navy/25">See details</span>
          <Link href={`${base}/projects/${project.slug}#ask`} aria-label={`Enquire about ${project.name}`} className="relative z-10 flex h-11 items-center justify-center rounded-lg bg-action text-white! hover:bg-action-hover">Enquire now</Link>
        </div>
      </div>
    </article>
  )
}
