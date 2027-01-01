import Link from 'next/link'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { buttonVariants } from '@/components/ui/button'
import { Facts } from '@/components/ui/facts'
import { Stats } from '@/components/ui/stats'
import {
  formatProjectCurrency,
  formatProjectNumber,
  formatProjectStatus,
  formatPropertyCategory,
  formatPropertyType,
  type ProjectWithDeveloper,
} from '@/lib/crm/inventory/project-types'

const date = (value: string | null) => (value ? new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value)) : null)

type Props = {
  canManage: boolean
  project: ProjectWithDeveloper
  unitCount: number
  configurationCount: number
  unitStatusCounts?: Record<
    string,
    number
  >
}

export function ProjectDetail({
  project,
  unitCount,
  configurationCount,
  unitStatusCounts = {},
  canManage,
}: Props) {
  const available =
    unitStatusCounts.available ?? 0

  const reserved =
    unitStatusCounts.reserved ?? 0

  const sold =
    unitStatusCounts.sold ?? 0

  const leased =
    unitStatusCounts.leased ?? 0

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <h1 className="text-2xl font-semibold">
            {project.name}
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            {project.developer?.name ??
              'No developer'}{' '}
            ·{' '}
            {formatPropertyType(
              project.property_type,
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {canManage ? (<Link
            href={`/dashboard/inventory/new?project=${project.id}`}
            className={buttonVariants()}
          >
            Add a home
          </Link>) : null}

          <Link
            href={`/dashboard/inventory?project=${project.id}`}
            className={buttonVariants({ variant: 'outline' })}
          >
            See its homes
          </Link>

          {canManage ? (<Link
            href={`/dashboard/inventory/projects/${project.id}/edit`}
            className={buttonVariants({ variant: 'outline' })}
          >
            Edit project
          </Link>) : null}
        </div>
      </div>

      <Stats
        label="Homes in this project"
        items={[
          { label: 'Homes added', value: unitCount },
          { label: 'Available', value: available },
          ...(reserved ? [{ label: 'Reserved', value: reserved }] : []),
          ...(sold ? [{ label: 'Sold', value: sold }] : []),
          ...(leased ? [{ label: 'Let', value: leased }] : []),
          { label: 'Home types', value: configurationCount },
        ]}
      />

      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent>
          <Facts
            className="grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-4"
            items={[
              ['Stage', formatProjectStatus(project.status)],
              ['Price from', formatProjectCurrency(project.price_min)],
              ['Price to', formatProjectCurrency(project.price_max)],
              ['Possession', date(project.possession_date)],
              ['Launch', date(project.launch_date)],
              ['Location', [project.city, project.state, project.postal_code].filter(Boolean).join(', ')],
              ['RERA number', project.rera_number],
              ['Category', formatPropertyCategory(project.property_category)],
              ['Land area', project.land_area_sqft ? `${formatProjectNumber(project.land_area_sqft)} sq ft` : null],
              ['Towers', project.total_towers],
              ['Floors', project.total_floors],
            ]}
          />
        </CardContent>
      </Card>

      {(project.description ||
        project.highlights) && (
        <Card>
          <CardHeader>
            <CardTitle>
              About the project
            </CardTitle>
          </CardHeader>

          <CardContent className="space-y-5">
            {project.description && (
              <div>
                <div className="text-xs font-medium text-muted-foreground">
                  Description
                </div>

                <p className="mt-1 whitespace-pre-wrap text-sm leading-6">
                  {project.description}
                </p>
              </div>
            )}

            {project.highlights && (
              <div>
                <div className="text-xs font-medium text-muted-foreground">
                  Highlights
                </div>

                <p className="mt-1 whitespace-pre-wrap text-sm leading-6">
                  {project.highlights}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}