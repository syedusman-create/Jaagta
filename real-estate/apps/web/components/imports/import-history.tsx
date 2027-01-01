import type { ImportJob } from '@/lib/crm/imports/types'

const when = (value: string) =>
  new Date(value).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })

export function ImportHistory({ jobs }: { jobs: ImportJob[] }) {
  if (!jobs.length) return <p className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">Nothing imported yet.</p>

  return (
    <ul className="divide-y rounded-xl border bg-card">
      {jobs.map((job) => (
        <li key={job.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-5 py-4">
          <span className="min-w-0">
            <span className="block truncate font-medium">{job.file_name}</span>
            <span className="text-sm text-muted-foreground">{when(job.created_at)}</span>
          </span>
          <span className="text-sm">
            {job.imported_rows} {job.import_type === 'leads' ? 'buyers' : 'homes'} added
            {job.invalid_rows ? <span className="text-destructive">, {job.invalid_rows} not added</span> : null}
          </span>
        </li>
      ))}
    </ul>
  )
}
