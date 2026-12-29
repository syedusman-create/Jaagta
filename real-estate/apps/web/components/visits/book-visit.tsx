'use client'

import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { VisitForm, type VisitHome } from '@/components/visits/visit-form'

export function BookVisit({ leadId, homes }: { leadId: string; homes: VisitHome[] }) {
  const [step, setStep] = useState<'closed' | 'open' | 'booked'>('closed')
  if (step === 'open') return <VisitForm leadId={leadId} homes={homes} onSaved={() => setStep('booked')} />
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button type="button" size="lg" onClick={() => setStep('open')}>
        Book a visit
      </Button>
      {step === 'booked' ? (
        <p role="status" className="text-sm text-muted-foreground">
          Visit booked. Tap Send details to tell the buyer.
        </p>
      ) : null}
    </div>
  )
}
