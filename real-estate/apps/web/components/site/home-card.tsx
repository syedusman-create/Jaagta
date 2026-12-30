import Link from 'next/link'

import { SaveHome } from '@/components/site/saved'
import { photoUrl } from '@/lib/photos/url'
import { homeFacts, homePlace, homePrice, homeTitle, isRental, type SiteHome } from '@/lib/site/types'
import { cn } from '@/lib/utils'

export function HomeCard({ base, home, large = false }: { base: string; home: SiteHome; large?: boolean }) {
  const title = `${homeTitle(home)} ${isRental(home) ? 'to rent' : 'for sale'}`
  return (
    <article className="group relative">
      <div className={cn('relative overflow-hidden rounded-xl bg-brand-navy/10', large ? 'aspect-[4/3] lg:aspect-[16/11]' : 'aspect-[4/3]')}>
        {home.photos[0] ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photoUrl(home.photos[0], large ? 'large' : 'small')} alt="" loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none" />
        ) : <span className="grid size-full place-items-center text-sm text-brand-navy/60">Photos on request</span>}
      </div>
      <SaveHome base={base} id={home.id} title={`${title}, ${home.project}`} className="absolute top-3 right-3 z-10" />
      <div className="pt-4">
        <p className={cn('font-bold tracking-tight', large ? 'text-3xl' : 'text-2xl')}>{homePrice(home)}</p>
        <h3 className="mt-1 text-base font-semibold"><Link href={`${base}/homes/${home.id}`} className="after:absolute after:inset-0 group-hover:underline">{title}</Link></h3>
        <p className="text-brand-navy/75">{[home.project, homePlace(home)].filter(Boolean).join(', ')}</p>
        <p className="mt-2 text-sm leading-6 text-brand-navy/75">{homeFacts(home).slice(0, large ? 6 : 3).join(', ')}</p>
      </div>
    </article>
  )
}
