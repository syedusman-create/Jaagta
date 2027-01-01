import { Stats } from '@/components/ui/stats'
import type { TaskMetrics } from '@/lib/crm/tasks/types'

export function TaskMetrics({ metrics }: { metrics: TaskMetrics }) {
  return (
    <Stats
      label="Tasks in numbers"
      items={[
        { label: 'Late', value: metrics.overdue, alert: metrics.overdue > 0 },
        { label: 'Due today', value: metrics.today },
        { label: 'To do', value: metrics.pending },
        { label: 'Started', value: metrics.inProgress },
        { label: 'Done', value: metrics.completed },
      ]}
    />
  )
}
