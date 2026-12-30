'use client'

import { Check } from 'lucide-react'
import { useOptimistic, useState, useTransition } from 'react'

import type { PatientPage } from '@/lib/public'
import { didExercise } from '@/lib/public-actions'
import { cn } from '@/lib/utils'

/** days: the last seven, the last one today */
export function Exercises({ link, exercises, days }: { link: string; exercises: PatientPage['exercises']; days: { day: string; letter: string }[] }) {
  return <ul className="mt-3 divide-y rounded-2xl border bg-card">{exercises.map((one) => <Exercise key={one.id} link={link} exercise={one} days={days} />)}</ul>
}

function Exercise({ link, exercise, days }: { link: string; exercise: PatientPage['exercises'][number]; days: { day: string; letter: string }[] }) {
  const today = days.at(-1)!.day
  const [failed, setFailed] = useState('')
  const [pending, begin] = useTransition()
  const [done, setDone] = useOptimistic(exercise.days.includes(today))
  const toggle = () => begin(async () => {
    setDone(!done)
    const result = await didExercise(link, exercise.id, !done).catch(() => ({ ok: false, message: 'That was not saved. Please try again.' }))
    setFailed(result.ok ? '' : result.message)
  })
  return (
    <li className="px-5 py-5">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0"><h3 className="text-base font-semibold break-words">{exercise.name}</h3>{exercise.often ? <p className="text-sm leading-6 text-muted-foreground">{exercise.often}</p> : null}</div>
        <button type="button" aria-pressed={done} disabled={pending} onClick={toggle} className={cn('flex h-10 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold', done ? 'border-brand-navy bg-brand-navy text-white' : 'bg-card hover:border-brand-gold')}>{done ? <Check className="size-4" aria-hidden="true" /> : null}{done ? 'Done today' : 'I did it today'}</button>
      </div>
      {exercise.how ? <p className="mt-2 leading-7 break-words whitespace-pre-line">{exercise.how}</p> : null}
      {exercise.video ? <a href={exercise.video} target="_blank" rel="noreferrer nofollow" className="mt-1 inline-block text-sm font-semibold underline">Watch how to do it</a> : null}
      <ol className="mt-3 flex gap-1.5" aria-label="The last seven days">
        {days.map((one) => { const on = one.day === today ? done : exercise.days.includes(one.day); return <li key={one.day} className={cn('grid size-8 place-items-center rounded-full text-xs font-semibold', on ? 'bg-brand-gold text-brand-navy-deep' : 'border text-muted-foreground')}>{one.letter}<span className="sr-only">{on ? ', done' : ', not done'}</span></li> })}
      </ol>
      {failed ? <p role="alert" className="mt-2 text-sm text-destructive">{failed}</p> : null}
    </li>
  )
}
