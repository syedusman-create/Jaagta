import { ChevronRight } from 'lucide-react'
import Link from 'next/link'

import { Card, CardContent } from '@/components/ui/card'
import { formatProjectStatus, type InventoryConfiguration, type ProjectWithDeveloper } from '@/lib/crm/inventory/project-types'
import { formatPrice } from '@/lib/site/types'

export type ProjectWithSizes = ProjectWithDeveloper & { sizes: InventoryConfiguration[] }

const area = (size: InventoryConfiguration) => {
  const feet = size.super_builtup_area_min ?? size.carpet_area_min
  return feet ? `${feet.toLocaleString('en-IN')} sq ft${size.super_builtup_area_min ? '' : ' carpet'}` : null
}

/** Projects sold for a builder, by size. Their homes are not entered one by one, so the list of units leaves them out. */
export function ProjectSection({ projects }: { projects: ProjectWithSizes[] }) {
  return (
    <section aria-labelledby="inventory-projects" className="space-y-3">
      <h2 id="inventory-projects" className="text-lg font-semibold">Projects ({projects.length})</h2>
      <Card>
        <CardContent className="divide-y p-0">
          {projects.map((project) => (
            <Link key={project.id} href={`/dashboard/inventory/projects/${project.id}`} className="group flex items-start gap-4 px-4 py-4 transition-colors hover:bg-muted/30">
              <span className="grid min-w-0 flex-1 gap-x-8 gap-y-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
                <span className="min-w-0">
                  <span className="block font-medium group-hover:underline">{project.name}</span>
                  <span className="block text-sm text-muted-foreground">{[project.developer?.name, project.city].filter(Boolean).join(', ')}</span>
                  <span className="block text-sm text-muted-foreground">{formatProjectStatus(project.status)}{project.on_website ? ', on your website' : ', not on your website'}</span>
                </span>
                {project.sizes.length ? (
                  <span className="grid content-start gap-1 text-sm">
                    {project.sizes.map((size) => (
                      <span key={size.id} className="flex justify-between gap-4"><span>{size.configuration_name}{area(size) ? <span className="text-muted-foreground">, {area(size)}</span> : null}</span><span className="shrink-0 font-medium tabular-nums">{size.price_min ? `From ${formatPrice(size.price_min)}` : 'No price yet'}</span></span>
                    ))}
                  </span>
                ) : <span className="text-sm text-muted-foreground">No sizes or prices yet. Open the project to add them.</span>}
              </span>
              <ChevronRight className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            </Link>
          ))}
        </CardContent>
      </Card>
    </section>
  )
}
