'use client'

import { useState, useTransition } from 'react'

import { completeTask, postponeTask } from '@/app/dashboard/tasks/actions'

const button = 'inline-flex h-10 items-center rounded-md border bg-card px-3 text-sm font-semibold hover:bg-muted disabled:opacity-60'

export function TodayTaskButtons({ id, title, canPostpone }: { id: string; title: string; canPostpone: boolean }) {
  const [pending, start] = useTransition()
  const [error, setError] = useState('')
  const run = (action: typeof completeTask) =>
    start(async () => {
      const result = await action(id).catch(() => ({ ok: false, message: 'That did not work. Please try again.' }))
      setError(result.ok ? '' : result.message)
    })

  return (
    <>
      <button type="button" disabled={pending} aria-label={`Done: ${title}`} onClick={() => run(completeTask)} className={button}>
        Done
      </button>
      {canPostpone ? (
        <button type="button" disabled={pending} aria-label={`Move to tomorrow: ${title}`} onClick={() => run(postponeTask)} className={button}>
          Tomorrow
        </button>
      ) : null}
      {error ? (
        <p role="alert" className="w-full text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </>
  )
}
