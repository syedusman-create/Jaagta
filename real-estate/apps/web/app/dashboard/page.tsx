import DashboardOverview from '@/components/dashboard/overview'
import { Today } from '@/components/dashboard/today'
import { can } from '@/lib/auth/access'
import { createClient } from '@/lib/backend/server'

export default async function DashboardPage() {
  const backend = await createClient()

  const { data: metrics, error } = await backend
    .from('tenant_dashboard_metrics')
    .select(
      'total_leads, open_leads, hot_leads, calls_last_24h, overdue_tasks, active_projects, available_units, active_listings',
    )
    .maybeSingle()
  if (error) throw new Error(error.message)

  const workspaceItems = [
    {
      title: 'Lead Workspace',
      description:
        'Review, qualify and follow up with leads.',
      href: '/dashboard/leads',
    },
    {
      title: 'Sales Pipeline',
      description:
        'Track opportunities from qualification to closure.',
      href: '/dashboard/deals',
    },
    {
      title: 'Task Queue',
      description:
        'Stay on top of calls, meetings and follow-ups.',
      href: '/dashboard/tasks',
    },
    {
      title: 'Property Matching',
      description:
        'Open a lead to see the homes that fit it.',
      href: '/dashboard/leads?temperature=hot',
    },
    {
      title: 'Inventory',
      description:
        'Explore projects, configurations and available units.',
      href: '/dashboard/inventory',
    },
  ]

  return (
    <DashboardOverview
      canManage={await can('reports.view')}
      metrics={metrics}
      today={<Today />}
      workspaceItems={workspaceItems}
    />
  )
}