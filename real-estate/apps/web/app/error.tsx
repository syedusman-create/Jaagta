'use client'

import DashboardError from '@/app/dashboard/error'

/** For failures outside the dashboard pages, such as its menu or an agency's website. */
export default function AppError(props: { reset: () => void }) {
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <DashboardError {...props} />
    </main>
  )
}
