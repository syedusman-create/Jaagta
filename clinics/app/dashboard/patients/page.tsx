import Link from 'next/link'

import { Button, buttonVariants } from '@/components/ui/button'
import { Empty, PageTitle } from '@/components/ui/fields'
import { Input } from '@/components/ui/input'
import { rows, session } from '@/lib/session'
import { when } from '@/lib/time'
import type { Patient, Visit } from '@/lib/types'

export default async function PatientsPage({ searchParams }: { searchParams: Promise<{ find?: string; show?: string }> }) {
  const query = await searchParams
  const find = (query.find ?? '').trim().slice(0, 60)
  const onlyFree = query.show === 'nothing-booked'
  const { backend } = await session()
  let request = backend.from('patients').select('id, name, phone, area').order('created_at', { ascending: false }).limit(100)
  const digits = find.replace(/\D/g, '')
  if (find) request = digits.length >= 4 ? request.ilike('phone', `%${digits.slice(-10)}%`) : request.ilike('name', `%${find.replace(/[%_*\\]/g, '')}%`)
  const patients = rows<Patient>(await request)
  const ids = patients.map((one) => one.id)
  const upcoming = ids.length
    ? rows<Visit>(await backend.from('visits').select('patient_id, starts_at').in('patient_id', ids).eq('status', 'booked').gte('starts_at', new Date().toISOString()).order('starts_at', { ascending: false }))
    : []
  // Latest first, so the soonest is what stays
  const next = new Map(upcoming.map((visit) => [visit.patient_id, visit.starts_at!]))

  const shown = onlyFree ? patients.filter((patient) => !next.has(patient.id)) : patients

  return (
    <div className="space-y-6">
      <PageTitle title="Patients" aside={<Link href="/dashboard/patients/new" className={buttonVariants({ className: 'h-10 px-4' })}>Add a patient</Link>} />
      <form className="flex gap-2" role="search">
        <Input name="find" type="search" defaultValue={find} placeholder="Name or phone number" aria-label="Find a patient" className="max-w-sm" />
        <Button type="submit" variant="outline" className="h-10 px-4">Find</Button>
      </form>
      {find ? null : (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Which patients">
          {[['', 'Everyone', patients.length], ['nothing-booked', 'Nothing booked', patients.length - next.size]].map(([show, label, number]) => (
            <Link key={show} href={show ? `/dashboard/patients?show=${show}` : '/dashboard/patients'} aria-current={onlyFree === Boolean(show) ? 'true' : undefined} className={buttonVariants({ variant: onlyFree === Boolean(show) ? 'secondary' : 'outline', size: 'lg' })}>
              {label} <span className="text-muted-foreground tabular-nums">{number}</span>
            </Link>
          ))}
        </div>
      )}
      <div className="rounded-xl border bg-card">
        {shown.length ? (
          <ul className="divide-y">
            {shown.map((patient) => (
              <li key={patient.id}>
                <Link href={`/dashboard/patients/${patient.id}`} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-3.5 hover:bg-muted/60 sm:px-5">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{patient.name}</span>
                    <span className="block text-sm text-muted-foreground">{patient.phone}{patient.area ? `, ${patient.area}` : ''}</span>
                  </span>
                  <span className="text-sm text-muted-foreground">{next.has(patient.id) ? `Next ${when(next.get(patient.id)!)}` : 'Nothing booked'}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>{onlyFree && patients.length ? 'Every patient here has a visit coming up.' : find ? `Nobody matches “${find}”.` : 'No patients yet. They appear here when they book on your page, or when you add them.'}</Empty>
        )}
      </div>
      {patients.length === 100 ? <p className="text-sm text-muted-foreground">These are the newest 100. Search to find anyone else.</p> : null}
    </div>
  )
}
