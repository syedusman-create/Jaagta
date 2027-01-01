import Link from 'next/link'

import type { DealPipelineRow, DealStage } from '@/lib/crm/deals/types'
import { formatRupees } from '@/lib/utils'

/** The stages side by side. On a phone each stage is a short list, and empty stages are left out. */
export function DealStageBoard({ stages, deals }: { stages: DealStage[]; deals: DealPipelineRow[] }) {
  if (!stages.length || !deals.length) return null

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">By stage</h2>
      <div className="grid gap-4 md:flex md:overflow-x-auto md:pb-2">
        {stages.map((stage) => {
          const here = deals.filter((deal) => deal.stage_id === stage.id)
          return (
            <div key={stage.id} className={`rounded-xl border bg-card p-3 md:w-60 md:shrink-0 ${here.length ? '' : 'hidden md:block'}`}>
              <div className="flex items-baseline justify-between gap-3 px-1 pb-3">
                <h3 className="font-semibold">
                  {stage.name} <span className="font-normal text-muted-foreground">({here.length})</span>
                </h3>
                {here.length ? <span className="text-sm text-muted-foreground tabular-nums">{formatRupees(here.reduce((sum, deal) => sum + Number(deal.deal_value ?? 0), 0))}</span> : null}
              </div>
              {here.length ? (
                <ul className="space-y-2">
                  {here.map((deal) => (
                    <li key={deal.deal_id}>
                      <Link href={`/dashboard/leads/${deal.lead_id}`} className="block rounded-lg border bg-background p-3 hover:bg-muted/50">
                        <span className="block font-medium break-words">{deal.person_name}</span>
                        <span className="mt-1 flex justify-between gap-3 text-sm text-muted-foreground tabular-nums">
                          <span>{deal.deal_value ? formatRupees(deal.deal_value) : 'No price yet'}</span>
                          <span>{deal.probability ?? deal.stage_probability ?? 0}% chance</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-1 pb-1 text-sm text-muted-foreground">Nobody here</p>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}
