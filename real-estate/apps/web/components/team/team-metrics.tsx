import { Stats } from '@/components/ui/stats'
import { sentence } from '@/lib/utils'

type TeamMetricsProps = { total: number; active: number; inactive: number; roleCounts: Record<string, number> }

export function TeamMetrics({ active, inactive, roleCounts }: TeamMetricsProps) {
  return (
    <Stats
      label="Team in numbers"
      items={[
        { label: 'Can sign in', value: active },
        ...(inactive ? [{ label: 'Switched off', value: inactive }] : []),
        ...Object.entries(roleCounts)
          .sort(([, a], [, b]) => b - a)
          .map(([role, count]) => ({ label: sentence(role), value: count })),
      ]}
    />
  )
}
