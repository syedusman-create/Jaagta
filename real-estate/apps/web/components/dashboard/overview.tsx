import { Building2, FileSpreadsheet, UserPlus } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'

import { buttonVariants } from '@/components/ui/button'
import { Stats } from '@/components/ui/stats'

type DashboardMetrics = {
  open_leads?: number | null
  hot_leads?: number | null
  calls_last_24h?: number | null
  overdue_tasks?: number | null
  available_units?: number | null
}

export default function DashboardOverview({ metrics, canManage, today }: { canManage: boolean; today: ReactNode; metrics: DashboardMetrics | null }) {
  const late = metrics?.overdue_tasks ?? 0
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Today</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/dashboard/leads/new" className={buttonVariants()}>
            <UserPlus aria-hidden="true" /> Add a buyer
          </Link>
          {canManage ? (
            <>
              <Link href="/dashboard/inventory/new" className={buttonVariants({ variant: 'outline' })}>
                <Building2 aria-hidden="true" /> Add a home
              </Link>
              <Link href="/dashboard/imports" className={buttonVariants({ variant: 'outline' })}>
                <FileSpreadsheet aria-hidden="true" /> Import a list
              </Link>
            </>
          ) : null}
        </div>
      </div>

      {today}

      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-lg font-semibold">In numbers</h2>
          {canManage ? (
            <Link href="/dashboard/reports" className="text-sm font-medium underline underline-offset-4">
              All reports
            </Link>
          ) : null}
        </div>
        <Stats
          label="In numbers"
          items={[
            { label: 'Open buyers', value: metrics?.open_leads ?? 0 },
            { label: 'Hot buyers', value: metrics?.hot_leads ?? 0 },
            { label: 'Calls in 24 hours', value: metrics?.calls_last_24h ?? 0 },
            { label: 'Late tasks', value: late, alert: late > 0 },
            { label: 'Homes available', value: metrics?.available_units ?? 0 },
          ]}
        />
      </section>
    </div>
  )
}
