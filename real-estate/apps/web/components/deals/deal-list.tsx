import Link from 'next/link'

import type { DealPipelineRow } from '@/lib/crm/deals/types'
import { formatRupees, sentence } from '@/lib/utils'

const day = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' })

const colours: Record<string, string> = {
  won: 'bg-emerald-100 text-emerald-900',
  lost: 'bg-muted text-muted-foreground',
  paused: 'bg-muted text-foreground',
  open: 'bg-brand-gold/25 text-brand-navy',
}

export function DealList({ deals, filtered }: { deals: DealPipelineRow[]; filtered: boolean }) {
  if (!deals.length) {
    return (
      <p className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">
        {filtered ? 'No sale matches this search.' : 'No sales yet. Open a buyer and choose a stage, and the sale appears here.'}
      </p>
    )
  }

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">All sales ({deals.length})</h2>
      <ul className="divide-y rounded-xl border bg-card">
        {deals.map((deal) => (
          <li key={deal.deal_id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 p-4">
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2">
                <Link href={`/dashboard/leads/${deal.lead_id}`} className="font-medium break-words hover:underline">
                  {deal.person_name}
                </Link>
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${colours[deal.status] ?? colours.open}`}>{deal.status === 'paused' ? 'On hold' : sentence(deal.status)}</span>
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {[deal.deal_name === deal.person_name ? null : deal.deal_name, deal.stage_name ?? 'No stage', deal.owner_name ?? 'Not assigned'].filter(Boolean).join(' · ')}
              </p>
            </div>
            <div className="text-sm sm:text-right">
              <p className="font-semibold tabular-nums">{deal.deal_value ? formatRupees(deal.deal_value) : 'No price yet'}</p>
              {deal.status === 'open' ? (
                <p className="mt-1 text-muted-foreground">
                  {deal.expected_close_date ? `Closes ${day.format(new Date(deal.expected_close_date))}` : 'No closing date'} · {deal.probability ?? deal.stage_probability ?? 0}% chance
                </p>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
