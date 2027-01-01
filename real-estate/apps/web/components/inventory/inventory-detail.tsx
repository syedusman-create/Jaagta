import { sentence } from '@/lib/utils'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Facts } from '@/components/ui/facts'
import { InventoryStatusBadge } from './inventory-status-badge'
import {
  formatCurrency,
  formatNumber,
  formatPropertyType,
  type Developer,
  type Listing,
  type Project,
  type ProjectConfiguration,
  type ProjectPhase,
  type ProjectTower,
  type Unit,
} from '@/lib/crm/inventory/types'

type Props = {
  unit: Unit
  project: Project | null
  developer: Developer | null
  configuration: ProjectConfiguration | null
  phase: ProjectPhase | null
  tower: ProjectTower | null
  listing: Listing | null
}

export function InventoryDetail({
  unit,
  project,
  developer,
  configuration,
  phase,
  tower,
  listing,
}: Props) {
  const feet = (value: number | string | null) => (value ? `${formatNumber(value)} sq ft` : null)

  return (
    <div className="grid items-start gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent>
          <Facts
            items={[
              ['Asking price', formatCurrency(unit.asking_price ?? listing?.asking_price)],
              ['Price per sq ft', formatCurrency(unit.price_per_sqft)],
              ['Status', <InventoryStatusBadge key="status" status={unit.status} />],
              ['Bedrooms', unit.bedrooms],
              ['Bathrooms', unit.bathrooms],
              ['Parking', unit.parking_count],
              ['Carpet area', feet(unit.carpet_area_sqft)],
              ['Built-up area', feet(unit.builtup_area_sqft)],
              ['Super built-up area', feet(unit.super_builtup_area_sqft)],
              ['Balcony', feet(unit.balcony_area_sqft)],
              ['Floor', unit.floor_number],
              ['Facing', unit.facing],
              ['Kind', project ? formatPropertyType(project.property_type) : null],
              ['Home type', configuration?.configuration_name],
              ['Tower', tower?.name],
              ['Phase', phase?.name],
              ['Developer', developer?.name],
            ]}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Listing</CardTitle>
        </CardHeader>
        <CardContent>
          {listing ? (
            <>
              <Facts
                className="grid grid-cols-2 gap-x-6 gap-y-5"
                items={[
                  ['For', sentence(listing.listing_type)],
                  ['Status', sentence(listing.status)],
                  ...(listing.asking_price ? [['Asking price', formatCurrency(listing.asking_price)] as [string, string]] : []),
                  ...(listing.rent_amount ? [['Rent', formatCurrency(listing.rent_amount)] as [string, string]] : []),
                  ...(listing.maintenance_amount ? [['Maintenance', formatCurrency(listing.maintenance_amount)] as [string, string]] : []),
                ]}
              />
              {listing.description ? <p className="mt-5 text-sm leading-6 whitespace-pre-line">{listing.description}</p> : null}
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Not listed yet, so buyers don’t see it on your website.</p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
