import { Stats } from '@/components/ui/stats'
import type { DealMetrics } from '@/lib/crm/deals/types'
import { formatRupees } from '@/lib/utils'

export function DealMetrics({ metrics }: { metrics: DealMetrics }) {
  return (
    <Stats
      label="Sales in numbers"
      items={[
        { label: 'Open sales', value: metrics.open },
        { label: 'Value of open sales', value: formatRupees(metrics.openValue) },
        { label: 'Likely to close', value: formatRupees(metrics.weightedValue) },
        { label: 'Won', value: metrics.won },
        { label: 'Value won', value: formatRupees(metrics.wonValue) },
      ]}
    />
  )
}
