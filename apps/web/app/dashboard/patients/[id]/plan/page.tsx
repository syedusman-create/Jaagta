import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import { PlanBuilder } from '@/components/plan-builder'
import { PageTitle } from '@/components/ui/fields'
import { rows, session } from '@/lib/session'
import { addDays, today } from '@/lib/time'
import type { Hours, Patient, Plan, Service } from '@/lib/types'

export default async function PlanPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string }> }) {
  const [{ id }, { from }] = await Promise.all([params, searchParams])
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const { backend, arranges, mine, readsNotes, practice } = await session()
  if (!readsNotes || !arranges.length) redirect(`/dashboard/patients/${id}`)
  const [patientResult, servicesResult, hoursResult, plansResult] = await Promise.all([
    backend.from('patients').select('*').eq('id', id),
    backend.from('services').select('*').eq('is_active', true).order('is_first_visit').order('created_at'),
    backend.from('hours').select('*').order('weekday').order('starts'),
    backend.from('plans').select('*').eq('patient_id', id).in('status', ['sent', 'changes']).order('created_at', { ascending: false }),
  ])
  const patient = rows<Patient>(patientResult)[0]
  if (!patient) notFound()
  const waiting = rows<Plan>(plansResult)

  return (
    <div className="space-y-6">
      <Link href={`/dashboard/patients/${id}`} className="inline-block text-sm font-semibold text-brand-gold-dark hover:underline">Back to {patient.name}</Link>
      <PageTitle title="Treatment plan">For {patient.name}. They accept it once, and every visit is booked.</PageTitle>
      <PlanBuilder
        patient={{ id, name: patient.name, hasAddress: Boolean(patient.address) }}
        professionals={arranges.map(({ id, name }) => ({ id, name }))}
        self={mine?.id ?? null}
        services={rows<Service>(servicesResult)}
        hours={rows<Hours>(hoursResult)}
        earlier={waiting.find((plan) => plan.id === from) ?? waiting[0] ?? null}
        tomorrow={addDays(today(), 1)}
        lateHours={practice.late_hours}
      />
    </div>
  )
}
