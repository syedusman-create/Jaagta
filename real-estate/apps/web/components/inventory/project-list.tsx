import Link from 'next/link'

import { formatProjectStatus, formatPropertyType, type ProjectWithDeveloper } from '@/lib/crm/inventory/project-types'
import { formatRupees } from '@/lib/utils'

const join = (parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(' · ')

function range(from: number | null, to: number | null) {
  if (from && to && from !== to) return `${formatRupees(from)} to ${formatRupees(to)}`
  if (from) return `From ${formatRupees(from)}`
  return to ? `Up to ${formatRupees(to)}` : 'No price yet'
}

export function ProjectList({ projects }: { projects: ProjectWithDeveloper[] }) {
  if (!projects.length) {
    return (
      <div className="rounded-xl border bg-card p-8 text-center">
        <p className="font-medium">No projects found</p>
        <p className="mt-1 text-sm text-muted-foreground">Add your first project, then the homes in it.</p>
      </div>
    )
  }

  return (
    <ul className="divide-y overflow-hidden rounded-xl border bg-card">
      {projects.map((project) => (
        <li key={project.id}>
          <Link href={`/dashboard/inventory/projects/${project.id}`} className="flex flex-col gap-x-6 gap-y-1 p-4 hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between">
            <span className="min-w-0">
              <span className="block font-medium break-words">{project.name}</span>
              <span className="block text-sm text-muted-foreground">{join([project.developer?.name, project.city, formatPropertyType(project.property_type)])}</span>
            </span>
            <span className="shrink-0 sm:text-right">
              <span className="block font-medium tabular-nums">{range(project.price_min, project.price_max)}</span>
              <span className="block text-sm text-muted-foreground">{join([formatProjectStatus(project.status), project.total_units ? `${project.total_units} homes in total` : null])}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
