import Link from 'next/link'

import { VisitItem } from '@/components/visits/visit-item'
import type { Visit } from '@/components/visits/visit-form'
import { createClient } from '@/lib/backend/server'
import { formatRupees } from '@/lib/utils'

const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', dateStyle: 'short' })

export default async function VisitsPage() {
  const backend = await createClient()
  const [bookedResult, pastResult, unitsResult, projectsResult] = await Promise.all([
    backend.from('visit_list').select('*').eq('status', 'booked').order('starts_at').limit(200),
    backend.from('visit_list').select('*').neq('status', 'booked').order('starts_at', { ascending: false }).limit(20),
    backend.from('units').select('id, unit_number, bedrooms, asking_price, project_id').in('status', ['available', 'reserved']).order('created_at', { ascending: false }).limit(500),
    backend.from('projects').select('id, name').limit(1000),
  ])
  const error = bookedResult.error ?? pastResult.error ?? unitsResult.error ?? projectsResult.error
  if (error) throw new Error(error.message)

  const projects = new Map<string, string>((projectsResult.data ?? []).map((project: any) => [project.id, project.name]))
  const homes = (unitsResult.data ?? []).map((home: any) => ({
    id: home.id as string,
    label: [
      projects.get(home.project_id),
      home.unit_number,
      home.bedrooms ? `${home.bedrooms} BHK` : null,
      home.asking_price ? formatRupees(home.asking_price) : null,
    ]
      .filter(Boolean)
      .join(' · '),
  }))

  const now = Date.now()
  const today = day.format(now)
  const booked = (bookedResult.data ?? []) as Visit[]
  const started = (visit: Visit) => new Date(visit.starts_at!).getTime() <= now
  const isToday = (visit: Visit) => day.format(new Date(visit.starts_at!)) === today
  const groups = [
    { title: 'Waiting for a result', visits: booked.filter(started) },
    { title: 'Today', visits: booked.filter((visit) => !started(visit) && isToday(visit)) },
    { title: 'Coming up', visits: booked.filter((visit) => !started(visit) && !isToday(visit)) },
    { title: 'Earlier', visits: (pastResult.data ?? []) as Visit[] },
  ].filter((group) => group.visits.length)

  return (
    <div className="max-w-4xl space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Site visits</h1>
        <p className="mt-1 text-sm text-muted-foreground">Book a visit from the buyer&apos;s page.</p>
      </div>

      {groups.length ? (
        groups.map((group) => (
          <section key={group.title} className="space-y-3">
            <h2 className="text-lg font-semibold">
              {group.title} ({group.visits.length})
            </h2>
            <ul className="space-y-3">
              {group.visits.map((visit) => (
                <VisitItem key={visit.id} visit={visit} homes={homes} now={now} showBuyer />
              ))}
            </ul>
          </section>
        ))
      ) : (
        <div className="rounded-xl border bg-card p-6 text-sm">
          <p className="text-muted-foreground">No visits are booked.</p>
          <Link href="/dashboard/leads" className="mt-4 inline-flex h-10 items-center rounded-md bg-action px-4 font-semibold text-action-foreground! hover:bg-action-hover">
            Choose a buyer
          </Link>
        </div>
      )}
    </div>
  )
}
