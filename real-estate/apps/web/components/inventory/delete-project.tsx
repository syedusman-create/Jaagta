'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { Button } from '@/components/ui/button'
import { deleteProject } from '@/lib/crm/inventory/project-actions'

export function DeleteProject({ projectId, name }: { projectId: string; name: string }) {
  const router = useRouter()
  const [pending, begin] = useTransition()
  const [message, setMessage] = useState('')
  return (
    <details className="rounded-xl border bg-card p-5 text-sm">
      <summary className="cursor-pointer font-medium">Delete this project</summary>
      <p className="mt-3 max-w-xl leading-6 text-muted-foreground">Deletes {name} with its sizes, prices and photos, and takes it off your website. This can’t be undone. To only take it off the website, choose Edit project instead.</p>
      <Button type="button" variant="destructive" size="lg" className="mt-3" disabled={pending} onClick={() => begin(async () => {
        const result = await deleteProject(projectId).catch(() => ({ ok: false, message: 'That did not work. Please try again.' }))
        if (result.ok) router.replace('/dashboard/inventory/projects')
        else setMessage(result.message ?? 'That did not work. Please try again.')
      })}>{pending ? 'Deleting…' : 'Delete for good'}</Button>
      {message ? <p role="alert" className="mt-3 font-medium text-destructive">{message}</p> : null}
    </details>
  )
}
