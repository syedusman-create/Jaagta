import DashboardOverview from '@/components/dashboard/overview'
import { Today } from '@/components/dashboard/today'
import { can } from '@/lib/auth/access'
import { createClient } from '@/lib/backend/server'

export default async function DashboardPage() {
  const backend = await createClient()

  const { data: metrics, error } = await backend
    .from('tenant_dashboard_metrics')
    .select('open_leads, hot_leads, calls_last_24h, overdue_tasks, available_units')
    .maybeSingle()
  if (error) throw new Error(error.message)

  return <DashboardOverview canManage={await can('reports.view')} metrics={metrics} today={<Today />} />
}
