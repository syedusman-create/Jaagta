import Link from 'next/link'

import { floorName, homePrice, homeTitle, type SiteHome, type SiteProject } from '@/lib/site/types'
import { cn } from '@/lib/utils'

/**
 * The building as a menu: every floor is a row of windows, and the floors with a
 * home on offer are lit. Drawn from the floors the agent entered, not a photo.
 */
export function Building({ base, project, homes, current }: { base: string; project: SiteProject; homes: SiteHome[]; current?: string }) {
  const placed = homes.filter((home) => home.floor !== null && home.floor >= 0)
  const top = Math.max(project.floors ?? 0, ...placed.map((home) => home.floor!))
  if (!placed.length || !project.floors || top < 2 || top > 70) return null
  const byFloor = new Map<number, SiteHome[]>()
  for (const home of placed) byFloor.set(home.floor!, [...(byFloor.get(home.floor!) ?? []), home])
  const thin = top > 24 ? 'h-1.5' : 'h-2.5'

  return (
    <div className="rounded-2xl bg-brand-navy-deep p-5 pt-10 text-white sm:p-8 sm:pt-12">
      <ol className="mx-auto max-w-md" aria-label={`Floors of ${project.name} with a home on offer, from the top`}>
        {Array.from({ length: top + 1 }, (_, index) => top - index).map((floor) => {
          const here = byFloor.get(floor)
          if (!here) return <li key={floor} aria-hidden="true" className="grid grid-cols-[2.5rem_1fr] items-center gap-3 py-[1.5px]"><span className={cn('text-right text-[10px] leading-none text-white/45 tabular-nums', floor % 5 && 'invisible')}>{floor || 'G'}</span><span className={cn('flex gap-1', thin)}>{Array.from({ length: 12 }, (_, window) => <span key={window} className="flex-1 rounded-[1px] bg-white/8" />)}</span></li>
          return (
            <li key={floor} className="grid grid-cols-[2.5rem_1fr] items-center gap-3 py-1">
              <span className="text-right text-sm font-bold text-brand-gold-light tabular-nums">{floor || 'G'}</span>
              <span className="grid gap-1">
                {here.map((home) => (
                  <Link key={home.id} href={`${base}/homes/${home.id}`} aria-current={home.id === current ? 'page' : undefined} className={cn('flex min-h-11 items-center justify-between gap-3 rounded-md px-3.5 text-sm font-semibold transition-colors', home.id === current ? 'bg-white text-brand-navy!' : 'bg-brand-gold text-brand-navy-deep! hover:bg-brand-gold-light')}>
                    <span><span className="sr-only">{floorName(floor)}, </span>{homeTitle(home)}</span><span className="tabular-nums">{homePrice(home)}</span>
                  </Link>
                ))}
              </span>
            </li>
          )
        })}
      </ol>
      <p className="mx-auto mt-4 max-w-md border-t border-white/20 pt-3 pl-[3.25rem] text-sm text-white/70">{current ? 'This home is the white row.' : 'Lit floors have a home on offer. Choose one to see it.'}{project.towers && project.towers > 1 ? ` The project has ${project.towers} towers, and all are shown as one here.` : ''}</p>
    </div>
  )
}
