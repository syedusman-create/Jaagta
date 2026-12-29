'use client'

import { X } from 'lucide-react'
import { useActionState, useEffect, useState } from 'react'

import { saveVisit } from '@/app/dashboard/visits/actions'
import { ActionForm } from '@/components/ui/action-form'
import { Button } from '@/components/ui/button'
import type { Tables } from '@realestate-crm/database'

export type Visit = Tables<'visit_list'>
export type VisitHome = { id: string; label: string }

const field = 'h-10 w-full rounded-md border bg-background px-3 text-sm'

/** 2027-01-02T11:00 in Indian time, as a datetime-local input needs it. */
function inputTime(value: string) {
  return new Date(new Date(value).getTime() + 330 * 60_000).toISOString().slice(0, 16)
}

/** Books a visit, or changes the one it is given. */
export function VisitForm({ leadId, homes, visit, onSaved }: { leadId: string; homes: VisitHome[]; visit?: Visit; onSaved: () => void }) {
  const [state, action, pending] = useActionState(saveVisit, { ok: true, message: '', saved: 0 })
  const [chosen, setChosen] = useState<string[]>(visit?.unit_ids ? visit.unit_ids.split(',') : [])

  useEffect(() => {
    if (state.saved) onSaved()
    // Only a new save counts, not a new onSaved from the parent
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.saved])

  return (
    <ActionForm action={action} className="grid gap-4 md:grid-cols-2">
      <input type="hidden" name="lead_id" value={leadId} />
      <input type="hidden" name="visit_id" value={visit?.id ?? ''} />
      {chosen.map((id) => (
        <input key={id} type="hidden" name="unit_id" value={id} />
      ))}

      <label className="space-y-2">
        <span className="text-sm font-medium">Date and time</span>
        <input name="starts_at" type="datetime-local" required defaultValue={visit?.starts_at ? inputTime(visit.starts_at) : ''} className={field} />
      </label>
      <label className="space-y-2">
        <span className="text-sm font-medium">How long</span>
        <select name="minutes" defaultValue={String(visit?.minutes ?? 60)} className={field}>
          <option value="30">30 minutes</option>
          <option value="60">1 hour</option>
          <option value="90">1 hour 30 minutes</option>
          <option value="120">2 hours</option>
          <option value="180">3 hours</option>
          <option value="240">4 hours</option>
        </select>
      </label>

      <div className="space-y-2 md:col-span-2">
        <label className="block space-y-2">
          <span className="text-sm font-medium">Homes to show</span>
          <select value="" onChange={(event) => setChosen([...chosen, event.target.value])} className={field}>
            <option value="">{chosen.length ? 'Add another home' : 'Add a home'}</option>
            {homes
              .filter((home) => !chosen.includes(home.id))
              .map((home) => (
                <option key={home.id} value={home.id}>
                  {home.label}
                </option>
              ))}
          </select>
        </label>
        {chosen.length ? (
          <ul className="space-y-2">
            {chosen.map((id) => {
              const label = homes.find((home) => home.id === id)?.label ?? 'A home that is no longer available'
              return (
                <li key={id} className="flex items-center justify-between gap-2 rounded-md bg-muted py-1 pr-1 pl-3 text-sm">
                  {label}
                  <button
                    type="button"
                    aria-label={`Remove ${label}`}
                    onClick={() => setChosen(chosen.filter((other) => other !== id))}
                    className="grid size-8 shrink-0 place-items-center rounded-md hover:bg-background"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </li>
              )
            })}
          </ul>
        ) : null}
      </div>

      <label className="space-y-2 md:col-span-2">
        <span className="text-sm font-medium">Where to meet</span>
        <input name="meeting_point" maxLength={300} defaultValue={visit?.meeting_point ?? ''} placeholder="Main gate, Lake View" className={field} />
      </label>
      <label className="space-y-2 md:col-span-2">
        <span className="text-sm font-medium">Notes for yourself</span>
        <textarea name="notes" rows={2} maxLength={2000} defaultValue={visit?.notes ?? ''} className="w-full rounded-md border bg-background px-3 py-2 text-sm" />
      </label>

      <div className="flex flex-wrap items-center gap-3 md:col-span-2">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? 'Saving…' : visit ? 'Save changes' : 'Book visit'}
        </Button>
        {state.message && !state.ok ? (
          <p role="alert" className="text-sm text-destructive">
            {state.message}
          </p>
        ) : null}
      </div>
    </ActionForm>
  )
}
