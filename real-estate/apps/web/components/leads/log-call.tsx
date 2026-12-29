'use client'

import { useActionState } from 'react'

import { logCall } from '@/app/dashboard/leads/[id]/actions'
import { ActionForm } from '@/components/ui/action-form'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

const field = 'h-10 w-full rounded-md border bg-background px-3 text-sm'

export function LogCall({ leadId }: { leadId: string }) {
  const [state, action, pending] = useActionState(logCall, { ok: true, message: '', saved: 0 })

  return (
    <Card>
      <CardHeader>
        <CardTitle>Log a call</CardTitle>
      </CardHeader>
      <CardContent>
        {/* A new key empties the form, but only once the call is saved */}
        <ActionForm key={state.saved} action={action} className="space-y-4">
          <input type="hidden" name="lead_id" value={leadId} />
          <label className="block space-y-2">
            <span className="text-sm font-medium">What happened?</span>
            <select name="outcome" className={field}>
              <option value="connected">Spoke to them</option>
              <option value="no_answer">No answer</option>
              <option value="busy">Busy</option>
              <option value="callback_requested">Asked me to call later</option>
              <option value="wrong_number">Wrong number</option>
            </select>
          </label>
          <label className="block space-y-2">
            <span className="text-sm font-medium">Notes</span>
            <textarea name="notes" rows={2} className="w-full rounded-md border bg-background px-3 py-2 text-sm" />
          </label>
          <label className="block space-y-2">
            <span className="text-sm font-medium">Follow up on (optional)</span>
            <input name="next_at" type="datetime-local" className={field} />
          </label>
          <div className="flex items-center gap-3">
            <Button type="submit" size="lg" disabled={pending}>
              {pending ? 'Saving…' : 'Save call'}
            </Button>
            {state.message ? (
              <p role="status" className={state.ok ? 'text-sm text-muted-foreground' : 'text-sm text-destructive'}>
                {state.message}
              </p>
            ) : null}
          </div>
        </ActionForm>
      </CardContent>
    </Card>
  )
}
