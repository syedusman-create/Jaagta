import { Phone } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'

import { TodayTaskButtons } from '@/components/dashboard/today-task-buttons'
import { can } from '@/lib/auth/access'
import { createClient } from '@/lib/backend/server'

const SHOWN = 8
const clock = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' })
const date = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short' })

function Row({ href, name, detail, late, children }: { href: string | null; name: string; detail: string; late?: boolean; children?: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 p-4">
      <div className="min-w-0">
        <p className="font-medium break-words">
          {href ? (
            <Link href={href} className="hover:underline">
              {name}
            </Link>
          ) : (
            name
          )}
        </p>
        <p className={`mt-0.5 text-sm ${late ? 'text-destructive' : 'text-muted-foreground'}`}>{detail}</p>
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </li>
  )
}

function Call({ phone, name }: { phone: string | null | undefined; name: string | null }) {
  if (!phone) return null
  return (
    <a
      href={`tel:${phone.replace(/[^\d+]/g, '')}`}
      aria-label={`Call ${name}`}
      className="inline-flex h-10 items-center gap-2 rounded-md bg-action px-3 text-sm font-semibold text-action-foreground! hover:bg-action-hover"
    >
      <Phone className="size-4" aria-hidden="true" /> Call
    </a>
  )
}

function List({ title, count, more, children }: { title: string; count: number; more: { href: string; label: string }; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-lg font-semibold">
          {title} ({count})
        </h2>
        <Link href={more.href} className="text-sm font-medium underline underline-offset-4">
          {more.label}
        </Link>
      </div>
      <ul className="divide-y rounded-xl border bg-card">{children}</ul>
    </section>
  )
}

/** What needs doing today. Agents see their own; managers see the whole agency's. */
export async function Today() {
  const backend = await createClient()
  const now = Date.now()
  const day = new Date(now + 330 * 60_000).toISOString().slice(0, 10)
  const endOfDay = new Date(`${day}T23:59:59+05:30`).toISOString()

  const [tasksResult, visitsResult, waitingResult, idleResult] = await Promise.all([
    backend
      .from('tasks')
      .select('id, lead_id, title, task_type, scheduled_at, created_at, assigned_to', { count: 'exact' })
      .in('status', ['pending', 'in_progress'])
      .lte('scheduled_at', endOfDay)
      .order('scheduled_at')
      .limit(SHOWN),
    backend.from('visit_list').select('*').eq('status', 'booked').lte('starts_at', endOfDay).order('starts_at').limit(50),
    backend.from('enquiry_inbox').select('lead_id', { count: 'exact', head: true }).not('waiting_since', 'is', null),
    backend.from('buyers_without_next_step').select('*', { count: 'exact' }).order('created_at').limit(5),
  ])
  const failed = tasksResult.error ?? visitsResult.error ?? waitingResult.error ?? idleResult.error
  if (failed) throw new Error(failed.message)

  const tasks = tasksResult.data ?? []
  const visits = visitsResult.data ?? []
  const idle = idleResult.data ?? []
  const waiting = waitingResult.count ?? 0

  const leadIds = [...new Set(tasks.map((task: any) => task.lead_id).filter(Boolean))]
  const [buyersResult, teamResult] = await Promise.all([
    leadIds.length ? backend.from('lead_dashboard').select('lead_id, person_name, phone').in('lead_id', leadIds) : { data: [], error: null },
    backend.from('users').select('id, full_name'),
  ])
  if (buyersResult.error || teamResult.error) throw new Error((buyersResult.error ?? teamResult.error)?.message)
  const buyers = new Map<string, any>((buyersResult.data ?? []).map((buyer: any) => [buyer.lead_id, buyer]))
  const team = new Map<string, string>((teamResult.data ?? []).map((user: any) => [user.id, user.full_name]))
  // Agents see only their own work, so a name is useful to managers with a team
  const showAgent = team.size > 1 && (await can('reports.view'))
  const agent = (name: string | null | undefined) => (showAgent ? (name ?? 'Not assigned') : null)
  const join = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(' · ')

  if (!waiting && !tasks.length && !visits.length && !idle.length) {
    return <p className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">Nothing is waiting for you today.</p>
  }

  return (
    <div className="max-w-4xl space-y-6">
      {waiting ? (
        <Link href="/dashboard/enquiries" className="flex items-center justify-between gap-4 rounded-xl bg-primary p-4 font-semibold text-primary-foreground!">
          {waiting === 1 ? '1 buyer is waiting for a reply' : `${waiting} buyers are waiting for a reply`}
          <span className="shrink-0 text-sm underline underline-offset-4">Open enquiries</span>
        </Link>
      ) : null}

      {visits.length ? (
        <List title="Visits" count={visits.length} more={{ href: '/dashboard/visits', label: 'All visits' }}>
          {visits.map((visit: any) => {
            const started = new Date(visit.starts_at).getTime() <= now
            return (
              <Row
                key={visit.id}
                href={`/dashboard/leads/${visit.lead_id}`}
                name={visit.buyer_name}
                detail={join(
                  started ? `Was on ${date.format(new Date(visit.starts_at))}, ${clock.format(new Date(visit.starts_at))}` : clock.format(new Date(visit.starts_at)),
                  visit.homes,
                  visit.meeting_point,
                  agent(visit.agent_name),
                )}
              >
                {started ? (
                  <Link href="/dashboard/visits" className="inline-flex h-10 items-center rounded-md border bg-card px-3 text-sm font-semibold hover:bg-muted">
                    Record the result
                  </Link>
                ) : (
                  <Call phone={visit.phone} name={visit.buyer_name} />
                )}
              </Row>
            )
          })}
        </List>
      ) : null}

      {tasks.length ? (
        <List title="To do today" count={tasksResult.count ?? tasks.length} more={{ href: '/dashboard/tasks', label: 'All tasks' }}>
          {tasks.map((task: any) => {
            const buyer = buyers.get(task.lead_id)
            const at = new Date(task.scheduled_at)
            // A new enquiry's call-back is due the moment it arrives: that is waiting, not late
            const waitingCall = task.task_type === 'callback' && at.getTime() - new Date(task.created_at).getTime() < 60_000
            const late = at.getTime() < now && !waitingCall
            return (
              <Row
                key={task.id}
                href={task.lead_id ? `/dashboard/leads/${task.lead_id}` : null}
                name={task.title}
                late={late}
                detail={join(
                  waitingCall
                    ? `Waiting since ${date.format(at)}, ${clock.format(at)}`
                    : late
                      ? `Late, was due ${date.format(at)}, ${clock.format(at)}`
                      : clock.format(at),
                  buyer && !task.title.includes(buyer.person_name) ? buyer.person_name : null,
                  agent(team.get(task.assigned_to)),
                )}
              >
                <Call phone={buyer?.phone} name={buyer?.person_name} />
                <TodayTaskButtons id={task.id} title={task.title} canPostpone={task.task_type !== 'confirm_viewing'} />
              </Row>
            )
          })}
        </List>
      ) : null}

      {idle.length ? (
        <List title="No next step planned" count={idleResult.count ?? idle.length} more={{ href: '/dashboard/leads', label: 'All buyers' }}>
          {idle.map((buyer: any) => (
            <Row
              key={buyer.lead_id}
              href={`/dashboard/leads/${buyer.lead_id}`}
              name={buyer.buyer_name}
              detail={join(buyer.last_contact_at ? `Last contact ${date.format(new Date(buyer.last_contact_at))}` : 'Not contacted yet', agent(buyer.agent_name))}
            >
              <Call phone={buyer.phone} name={buyer.buyer_name} />
              <Link
                href={`/dashboard/tasks?create=1&lead=${buyer.lead_id}`}
                aria-label={`Plan a follow-up with ${buyer.buyer_name}`}
                className="inline-flex h-10 items-center rounded-md border bg-card px-3 text-sm font-semibold hover:bg-muted"
              >
                Plan
              </Link>
            </Row>
          ))}
        </List>
      ) : null}
    </div>
  )
}
