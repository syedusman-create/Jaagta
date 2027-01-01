import Link from 'next/link'
import { buttonVariants } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  formatProjectNumber,
  type InventoryConfiguration,
} from '@/lib/crm/inventory/project-types'
import { formatRupees } from '@/lib/utils'

/** 900 to 1,100 sq ft, or the one number there is */
function span(from: number | null, to: number | null, format: (value: number) => string, unit: string) {
  const ends = [...new Set([from, to].filter((value): value is number => Boolean(value)))]
  return ends.length ? `${ends.map(format).join(' to ')}${unit}` : null
}

type Props = {
  canManage: boolean
  projectId: string
  configurations: InventoryConfiguration[]
}

export function ProjectConfigurations({
  projectId,
  configurations,
  canManage,
}: Props) {
  return (
    <Card>
      <CardContent className="p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-4">
          <div>
            <h2 className="font-semibold">
              Home types
            </h2>
            <p className="text-sm text-muted-foreground">
              The sizes sold in this project, such as 2 BHK or 3 BHK.
            </p>
          </div>

          {canManage ? (<Link
            href={`/dashboard/inventory/projects/${projectId}/configurations/new`}
            className={buttonVariants()}
          >
            Add a home type
          </Link>) : null}
        </div>

        {configurations.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <p className="font-medium">
              No home types yet.
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Add the first size, such as 2 BHK, for this
              project.
            </p>
          </div>
        ) : (
          <ul className="divide-y">
            {configurations.map((type) => (
              <li key={type.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 p-4">
                <div className="min-w-0">
                  <p className="font-medium">{type.configuration_name}</p>
                  <p className="text-sm text-muted-foreground">
                    {[
                      type.bedrooms ? `${type.bedrooms} bed` : null,
                      type.bathrooms ? `${type.bathrooms} bath` : null,
                      span(type.carpet_area_min, type.carpet_area_max, formatProjectNumber, ' sq ft carpet'),
                      span(type.super_builtup_area_min, type.super_builtup_area_max, formatProjectNumber, ' sq ft super built-up'),
                      type.total_available_units ? `${type.total_available_units} available` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <p className="font-medium tabular-nums">{span(type.price_min, type.price_max, formatRupees, '') ?? 'No price yet'}</p>
                  {canManage ? (
                    <Link
                      href={`/dashboard/inventory/projects/${projectId}/configurations/${type.id}/edit`}
                      aria-label={`Edit ${type.configuration_name}`}
                      className={buttonVariants({ variant: 'outline' })}
                    >
                      Edit
                    </Link>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}