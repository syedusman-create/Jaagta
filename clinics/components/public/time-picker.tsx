'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useState } from 'react'

import { Button } from '@/components/ui/button'
import { addDays, clock, dayOf, longDay, noon, shortDay } from '@/lib/time'
import { cn } from '@/lib/utils'

/** Two weeks of free times: a day, then a time. */
export function TimePicker({ load, from, chosen, onChoose, phone }: {
  /** Has to stay the same function while the choice before it stays the same */
  load: (from: string) => Promise<string[] | null>
  from: string
  chosen: string | null
  onChoose: (time: string) => void
  phone: string | null
}) {
  const [start, setStart] = useState(from)
  const [answer, setAnswer] = useState<{ start: string; load: unknown; times: string[] | null } | null>(null)
  const [picked, setPicked] = useState<string | null>(chosen ? dayOf(chosen) : null)

  useEffect(() => {
    let current = true
    load(start).catch(() => null).then((times) => { if (current) setAnswer({ start, load, times }) })
    return () => { current = false }
  }, [load, start])

  const ready = answer?.start === start && answer.load === load
  const times = ready ? answer.times : undefined
  const days = Map.groupBy(times ?? [], dayOf)
  const day = picked && days.has(picked) ? picked : ([...days.keys()][0] ?? null)

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold">{shortDay(noon(start))} to {shortDay(noon(addDays(start, 13)))}</p>
        <span className="flex gap-1.5">
          <Button type="button" variant="outline" className="size-10" aria-label="Two weeks earlier" disabled={start <= from} onClick={() => setStart(addDays(start, -14))}><ChevronLeft /></Button>
          <Button type="button" variant="outline" className="size-10" aria-label="Two weeks later" disabled={start >= addDays(from, 98)} onClick={() => setStart(addDays(start, 14))}><ChevronRight /></Button>
        </span>
      </div>

      {times === undefined ? <p role="status" className="py-6 text-sm text-muted-foreground">Looking for free times…</p> : null}
      {times === null ? <p role="alert" className="py-6 text-sm leading-6 text-destructive">The free times could not be loaded. Please try again{phone ? `, or call ${phone}` : ''}.</p> : null}
      {times?.length === 0 ? <p className="py-6 text-sm leading-6 text-muted-foreground">Nothing is free in these two weeks. Look at later dates{phone ? `, or call ${phone}` : ''}.</p> : null}

      {day ? (
        <>
          <div className="mt-3 grid grid-cols-4 gap-1.5 sm:grid-cols-5" role="group" aria-label="Day">
            {[...days.keys()].map((one) => {
              const [weekday, date] = shortDay(noon(one)).split(/,\s*/)
              return (
                <button key={one} type="button" aria-pressed={one === day} aria-label={longDay(noon(one))} onClick={() => setPicked(one)}
                  className={cn('rounded-lg border px-1 py-2 text-center text-sm transition-colors', one === day ? 'border-brand-navy bg-brand-navy text-white' : 'bg-card hover:border-brand-gold')}>
                  <span className="block text-xs opacity-75">{weekday}</span><span className="font-semibold">{date}</span>
                </button>
              )
            })}
          </div>
          <div className="mt-4 grid grid-cols-3 gap-1.5 sm:grid-cols-4" role="group" aria-label={`Times on ${longDay(noon(day))}`}>
            {days.get(day)!.map((one) => (
              <button key={one} type="button" aria-pressed={one === chosen} onClick={() => onChoose(one)}
                className={cn('h-11 rounded-lg border text-sm font-semibold tabular-nums transition-colors', one === chosen ? 'border-action bg-action text-white' : 'bg-card hover:border-brand-gold')}>
                {clock(one)}
              </button>
            ))}
          </div>
        </>
      ) : null}
    </div>
  )
}
