import { Stats } from '@/components/ui/stats'
import type { InventoryMetrics } from '@/lib/crm/inventory/types'

const states = [
  ['available', 'Available'],
  ['reserved', 'Reserved'],
  ['sold', 'Sold'],
  ['leased', 'Let'],
  ['maintenance', 'Under repair'],
  ['offMarket', 'Off the market'],
] as const

export function InventoryMetrics({ metrics }: { metrics: InventoryMetrics }) {
  return (
    <Stats
      label="Homes in numbers"
      items={[
        { label: 'All homes', value: metrics.total },
        ...states.filter(([key]) => key === 'available' || metrics[key] > 0).map(([key, label]) => ({ label, value: metrics[key] })),
      ]}
    />
  )
}
