'use client'

import { useActionState, useState } from 'react'

import { saveSale } from '@/app/dashboard/deals/actions'
import { ActionForm } from '@/components/ui/action-form'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { DealRow, DealStage } from '@/lib/crm/deals/types'

const field = 'h-10 w-full rounded-md border bg-background px-3 text-sm'

export type SaleHome = { id: string; label: string }

export function LeadSale({
  leadId,
  stageId,
  deal,
  stages,
  homes,
}: {
  leadId: string
  stageId: string | null
  deal: DealRow | null
  stages: DealStage[]
  homes: SaleHome[]
}) {
  const [state, action, pending] = useActionState(saveSale, { ok: true, message: '' })
  const [stage, setStage] = useState(stageId ?? '')
  // Booking a site visit can move the stage while this card is open
  const [saved, setSaved] = useState(stageId)
  if (saved !== stageId) {
    setSaved(stageId)
    setStage(stageId ?? '')
  }
  const type = stages.find((item) => item.id === stage)?.stage_type

  return (
    <Card>
      <CardHeader>
        <CardTitle>Sale</CardTitle>
      </CardHeader>
      <CardContent>
        <ActionForm action={action} className="grid gap-4 md:grid-cols-2">
          <input type="hidden" name="lead_id" value={leadId} />

          <label className="space-y-2">
            <span className="text-sm font-medium">Stage</span>
            <select name="stage_id" value={stage} onChange={(event) => setStage(event.target.value)} className={field}>
              <option value="">New</option>
              {stages.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>

          {stage ? (
            <>
              <label className="space-y-2">
                <span className="text-sm font-medium">Home</span>
                <select key={deal?.unit_id ?? ''} name="unit_id" defaultValue={deal?.unit_id ?? ''} className={field}>
                  <option value="">Not chosen yet</option>
                  {homes.map((home) => (
                    <option key={home.id} value={home.id}>
                      {home.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-2">
                <span className="text-sm font-medium">Price (₹)</span>
                <input
                  key={deal?.deal_value ?? ''}
                  name="deal_value"
                  type="number"
                  min="0"
                  step="any"
                  inputMode="numeric"
                  defaultValue={deal?.deal_value ?? ''}
                  placeholder="The home's price if left empty"
                  className={field}
                />
              </label>
              {type === 'closed_lost' ? (
                <label className="space-y-2">
                  <span className="text-sm font-medium">Why was it lost?</span>
                  <input name="lost_reason" required maxLength={300} defaultValue={deal?.lost_reason ?? ''} className={field} />
                </label>
              ) : type === 'closed_won' ? null : (
                <>
                  <label className="space-y-2">
                    <span className="text-sm font-medium">Expected to close on</span>
                    <input name="expected_close_date" type="date" defaultValue={deal?.expected_close_date ?? ''} className={field} />
                  </label>
                  <label className="flex items-center gap-2 text-sm md:col-span-2">
                    <input name="paused" type="checkbox" defaultChecked={deal?.status === 'paused'} className="size-4 accent-primary" />
                    On hold for now
                  </label>
                </>
              )}
            </>
          ) : null}

          <div className="flex items-center justify-between gap-4 md:col-span-2">
            <p role="status" className={state.ok ? 'text-sm text-muted-foreground' : 'text-sm text-destructive'}>
              {state.message ||
                (type === 'under_contract'
                  ? 'The home will be marked as reserved.'
                  : type === 'closed_won'
                    ? 'The home will be marked as sold and come off your website.'
                    : '')}
            </p>
            <Button type="submit" size="lg" disabled={pending}>
              {pending ? 'Saving…' : 'Save sale'}
            </Button>
          </div>
        </ActionForm>
      </CardContent>
    </Card>
  )
}
