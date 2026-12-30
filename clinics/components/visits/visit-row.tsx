import { Home, MapPin } from 'lucide-react'
import Link from 'next/link'

import { clock } from '@/lib/time'
import { counts, PLACE, STATUS, type Visit } from '@/lib/types'
import { cn } from '@/lib/utils'

/** One visit in a day. The whole row opens it. */
export function VisitRow({ visit, patient, area, total, who }: { visit: Visit; patient: string; area?: string | null; total?: number; who?: string }) {
  const over = visit.status !== 'booked'
  return (
    <li>
      <Link href={`/dashboard/visits/${visit.id}`} className="grid grid-cols-[4.75rem_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/60 sm:px-5">
        <span className={cn('text-sm leading-5 font-semibold tabular-nums', over && 'text-muted-foreground')}>
          {visit.starts_at ? clock(visit.starts_at) : 'No time'}
          <span className="block text-xs font-normal text-muted-foreground">{visit.minutes} min</span>
        </span>
        <span className="min-w-0">
          <span className={cn('block truncate font-semibold', over && 'text-muted-foreground')}>{patient}</span>
          <span className="block truncate text-sm text-muted-foreground">
            {visit.title}
            {visit.number && total ? `, visit ${visit.number} of ${total}` : ''}
            {who ? `, ${who}` : ''}
          </span>
        </span>
        <span className="flex flex-col items-end gap-1 text-xs text-muted-foreground">
          {over || visit.started_at ? (
            <span className={cn('font-semibold', visit.status === 'missed' || visit.status === 'late' ? 'text-destructive' : 'text-foreground')}>{over ? STATUS[visit.status] : 'Started'}</span>
          ) : null}
          <span className="inline-flex items-center gap-1">
            {visit.place === 'home' ? <Home className="size-3.5" aria-hidden="true" /> : <MapPin className="size-3.5" aria-hidden="true" />}
            {visit.place === 'home' && area ? area : PLACE[visit.place]}
          </span>
          {counts(visit.status) && visit.fee > 0 && !visit.paid_at ? <span className="font-semibold text-brand-gold-dark">Not paid</span> : null}
        </span>
      </Link>
    </li>
  )
}
