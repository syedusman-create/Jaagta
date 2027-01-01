import { ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'

import { buttonVariants } from '@/components/ui/button'
import { PageTitle } from '@/components/ui/fields'
import { rows, session } from '@/lib/session'
import { addDays, clock, dayOf, isDay, longDay, noon, shortDay, startOf, today, weekdayOf } from '@/lib/time'
import { VISIT, count, type Patient, type Visit } from '@/lib/types'
import { cn } from '@/lib/utils'

export default async function WeekPage({ searchParams }: { searchParams: Promise<{ from?: string; who?: string }> }) {
  const query = await searchParams
  const { backend, professionals } = await session()
  const base = isDay(query.from) ? query.from : today()
  const monday = addDays(base, 1 - weekdayOf(base))
  const active = professionals.filter((one) => one.is_active)
  const who = active.find((one) => one.id === query.who)?.id

  let request = backend.from('visits').select(VISIT).gte('starts_at', startOf(monday)).lt('starts_at', startOf(addDays(monday, 7))).neq('status', 'cancelled').order('starts_at')
  if (who) request = request.eq('professional_id', who)
  const [visitsResult, offResult] = await Promise.all([
    request,
    backend.from('time_off').select('professional_id, first_day, last_day').lte('first_day', addDays(monday, 6)).gte('last_day', monday),
  ])
  const visits = rows<Visit>(visitsResult)
  const off = rows<{ professional_id: string; first_day: string; last_day: string }>(offResult).filter((one) => !who || one.professional_id === who)
  const ids = [...new Set(visits.map((visit) => visit.patient_id))]
  const patients = new Map((ids.length ? await backend.from('patients').select('id, name, area').in('id', ids).then(rows<Patient>) : []).map((one) => [one.id, one]))
  const link = (from: string) => `/dashboard/week?from=${from}${who ? `&who=${who}` : ''}`

  return (
    <div className="space-y-6">
      <PageTitle
        title="Week"
        aside={
          <div className="flex items-center gap-2">
            <Link href={link(today())} className={buttonVariants({ variant: 'outline', size: 'lg' })}>This week</Link>
            <Link href={link(addDays(monday, -7))} aria-label="The week before" className={buttonVariants({ variant: 'outline', size: 'icon-lg' })}><ChevronLeft /></Link>
            <Link href={link(addDays(monday, 7))} aria-label="The week after" className={buttonVariants({ variant: 'outline', size: 'icon-lg' })}><ChevronRight /></Link>
          </div>
        }
      >
        {shortDay(noon(monday))} to {shortDay(noon(addDays(monday, 6)))}. {count(visits.length, 'visit')}.
      </PageTitle>

      {active.length > 1 ? (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Whose week">
          {[{ id: '', name: 'Everyone' }, ...active].map((one) => (
            <Link
              key={one.id}
              href={`/dashboard/week?from=${monday}${one.id ? `&who=${one.id}` : ''}`}
              aria-current={(who ?? '') === one.id ? 'true' : undefined}
              className={buttonVariants({ variant: (who ?? '') === one.id ? 'secondary' : 'outline', size: 'lg' })}
            >
              {one.name}
            </Link>
          ))}
        </div>
      ) : null}

      <div className="overflow-hidden rounded-xl border bg-border">
        <div className="grid gap-px lg:grid-cols-7">
          {Array.from({ length: 7 }, (_, i) => addDays(monday, i)).map((day) => {
            const list = visits.filter((visit) => visit.starts_at && dayOf(visit.starts_at) === day)
            const isOff = off.some((one) => one.first_day <= day && one.last_day >= day)
            return (
              <section key={day} aria-label={longDay(noon(day))} className={cn('min-w-0 bg-card lg:min-h-80', !list.length && day < today() && monday <= today() && today() < addDays(monday, 7) && 'hidden lg:block')}>
                <h2 className={cn('border-b px-3 py-2.5 text-sm', day === today() && 'bg-brand-navy text-white')}>
                  <Link href={`/dashboard?day=${day}`} className="hover:underline">{shortDay(noon(day))}</Link>
                </h2>
                {list.length ? (
                  <ul className="space-y-1.5 p-2">
                    {list.map((visit) => (
                      <li key={visit.id}>
                        <Link
                          href={`/dashboard/visits/${visit.id}`}
                          className={cn(
                            'block rounded-md border-l-[3px] px-2.5 py-1.5 text-xs leading-5 hover:bg-accent',
                            visit.place === 'home' ? 'border-brand-gold bg-accent/50' : 'border-brand-navy-soft bg-secondary',
                            visit.status !== 'booked' && 'opacity-60',
                          )}
                        >
                          <span className="font-semibold tabular-nums">{clock(visit.starts_at!)}</span>
                          <span className="block truncate text-sm font-medium">{patients.get(visit.patient_id)?.name}</span>
                          <span className="block truncate text-muted-foreground">{visit.place === 'home' ? (patients.get(visit.patient_id)?.area ?? 'At home') : 'Clinic'}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="px-3 py-2.5 text-xs text-muted-foreground">{isOff ? 'Day off' : 'No visits'}</p>
                )}
              </section>
            )
          })}
        </div>
      </div>
      <p className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-2"><span className="h-3 w-[3px] bg-brand-gold" />Home visit</span>
        <span className="inline-flex items-center gap-2"><span className="h-3 w-[3px] bg-brand-navy-soft" />Clinic visit</span>
      </p>
    </div>
  )
}
