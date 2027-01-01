import Link from 'next/link'

export default function DashboardNotFound() {
  return (
    <div className="max-w-md space-y-4 rounded-xl border bg-card p-6">
      <h1 className="text-xl font-semibold">Nothing here</h1>
      <p className="text-sm text-muted-foreground">It was removed, or it belongs to a colleague.</p>
      <Link href="/dashboard" className="inline-flex h-9 items-center rounded-lg bg-action px-3 text-sm font-medium text-action-foreground! hover:bg-action-hover">
        Go to the overview
      </Link>
    </div>
  )
}
