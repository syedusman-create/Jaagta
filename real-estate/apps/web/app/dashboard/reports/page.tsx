import Link from 'next/link'
import type { ReactNode } from 'react'

import { buttonVariants } from '@/components/ui/button'
import { Stats } from '@/components/ui/stats'
import { createClient } from '@/lib/backend/server'
import { formatRupees, sentence } from '@/lib/utils'

const day = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' })
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

function Panel({ title, note, empty, children }: { title: string; note: string; empty: string | null; children: ReactNode }) {
  return (
    <section className="rounded-xl border bg-card p-5">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-0.5 text-sm text-muted-foreground">{note}</p>
      {empty ? <p className="mt-5 text-sm text-muted-foreground">{empty}</p> : <ul className="mt-4 divide-y">{children}</ul>}
    </section>
  )
}

function Row({ name, detail, value, note, share }: { name: ReactNode; detail: string; value: string; note: string; share?: number }) {
  return (
    <li className="py-3 last:pb-0">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="font-medium break-words">{name}</p>
          <p className="text-sm text-muted-foreground">{detail}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-semibold tabular-nums">{value}</p>
          <p className="text-sm text-muted-foreground">{note}</p>
        </div>
      </div>
      {share === undefined ? null : (
        <div className="mt-2 h-1.5 rounded-full bg-muted" aria-hidden="true">
          <div className="h-full rounded-full bg-brand-gold" style={{ width: `${share * 100}%` }} />
        </div>
      )}
    </li>
  )
}

export default async function ReportsPage() {
  const db = (await createClient()) as any
  const [metrics, agents, stages, sources, deals] = await Promise.all([
    db.from('tenant_dashboard_metrics').select('total_leads').maybeSingle(),
    db.from('agent_sales_performance').select('*').order('weighted_pipeline_value', { ascending: false }),
    db.from('sales_funnel_performance').select('*').order('display_order'),
    db.from('source_sales_performance').select('*').order('won_value', { ascending: false }),
    db
      .from('deal_pipeline')
      .select('deal_id, lead_id, person_name, deal_value, expected_close_date, probability, stage_probability, stage_name, owner_name')
      .eq('status', 'open')
      .order('expected_close_date', { ascending: true })
      .limit(12),
  ])
  const failed = [metrics, agents, stages, sources, deals].find((result) => result.error)
  if (failed) throw new Error(failed.error.message)

  const people: any[] = agents.data ?? []
  const steps: any[] = stages.data ?? []
  const from: any[] = sources.data ?? []
  const closing: any[] = deals.data ?? []
  const sum = (key: string) => people.reduce((total, row) => total + Number(row[key] ?? 0), 0)
  const mostOpen = Math.max(...people.map((row) => Number(row.pipeline_value ?? 0)), 1)
  const mostBuyers = Math.max(...steps.map((row) => Number(row.opportunities ?? 0)), 1)

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Reports</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">Where your sales stand, who is closing them, and where your buyers come from.</p>
        </div>
        <Link href="/dashboard/deals" className={buttonVariants({ variant: 'outline' })}>
          All sales
        </Link>
      </div>

      <Stats
        label="The agency in numbers"
        items={[
          { label: 'Buyers so far', value: metrics.data?.total_leads ?? 0 },
          { label: 'Value of open sales', value: formatRupees(sum('pipeline_value')) },
          { label: 'Likely to close', value: formatRupees(sum('weighted_pipeline_value')) },
          { label: 'Sales won', value: sum('won_opportunities') },
          { label: 'Value won', value: formatRupees(sum('won_value')) },
        ]}
      />

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Panel title="By stage" note="How many sales are at each stage, and what they are worth." empty={steps.length ? null : 'No sales yet.'}>
          {steps.map((stage) => (
            <Row
              key={stage.stage_id ?? stage.stage_name}
              name={stage.stage_name ?? 'No stage'}
              detail={count(Number(stage.opportunities ?? 0), 'sale', 'sales')}
              value={formatRupees(stage.value)}
              note={`${Number(stage.win_probability ?? 0)}% chance`}
              share={Number(stage.opportunities ?? 0) / mostBuyers}
            />
          ))}
        </Panel>

        <Panel title="By person" note="Open sales each person is handling, and how many they have won." empty={people.length ? null : 'Nobody has a buyer yet.'}>
          {people.map((agent) => (
            <Row
              key={agent.agent_id ?? agent.agent_name}
              name={agent.agent_name}
              detail={`${count(Number(agent.leads ?? 0), 'buyer', 'buyers')} · ${count(Number(agent.opportunities ?? 0), 'sale', 'sales')}`}
              value={formatRupees(agent.pipeline_value)}
              note={`${Number(agent.won_opportunities ?? 0)} won`}
              share={Number(agent.pipeline_value ?? 0) / mostOpen}
            />
          ))}
        </Panel>

        <Panel title="Where buyers come from" note="Which sources bring buyers, and which of them buy." empty={from.length ? null : 'No buyers yet.'}>
          {from.slice(0, 10).map((source) => (
            <Row
              key={`${source.platform}-${source.source_name}`}
              name={source.source_name}
              detail={[source.platform && source.platform !== source.source_name ? sentence(source.platform) : null, count(Number(source.leads ?? 0), 'buyer', 'buyers')].filter(Boolean).join(' · ')}
              value={formatRupees(source.won_value)}
              note={`${Number(source.won_opportunities ?? 0)} won`}
            />
          ))}
        </Panel>

        <Panel title="Closing next" note="Open sales, soonest closing date first." empty={closing.length ? null : 'No open sales.'}>
          {closing.map((deal) => (
            <Row
              key={deal.deal_id}
              name={
                <Link href={`/dashboard/leads/${deal.lead_id}`} className="hover:underline">
                  {deal.person_name}
                </Link>
              }
              detail={[deal.stage_name ?? 'No stage', deal.owner_name ?? 'Not assigned'].join(' · ')}
              value={deal.deal_value ? formatRupees(deal.deal_value) : 'No price yet'}
              note={deal.expected_close_date ? day.format(new Date(deal.expected_close_date)) : 'No closing date'}
            />
          ))}
        </Panel>
      </div>
    </div>
  )
}
