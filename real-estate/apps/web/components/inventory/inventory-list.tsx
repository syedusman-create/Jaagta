import Link from 'next/link'

import { buttonVariants } from '@/components/ui/button'
import { formatCurrency, formatListingType, formatNumber, type InventoryItem } from '@/lib/crm/inventory/types'

import { InventoryStatusBadge } from './inventory-status-badge'

const area = (item: InventoryItem) => {
  const [feet, kind] = item.super_builtup_area_sqft
    ? [item.super_builtup_area_sqft, '']
    : item.builtup_area_sqft
      ? [item.builtup_area_sqft, ' built-up']
      : [item.carpet_area_sqft, ' carpet']
  return feet ? `${formatNumber(feet)} sq ft${kind}` : null
}

const price = (item: InventoryItem) => {
  const amount = item.listing?.asking_price ?? item.listing?.rent_amount ?? item.asking_price
  if (!amount) return 'No price yet'
  return `${formatCurrency(amount)}${item.listing?.rent_amount && !item.listing.asking_price ? ' a month' : ''}`
}

const join = (parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(' · ')

export function InventoryList({ items }: { items: InventoryItem[] }) {
  if (!items.length) {
    return (
      <div className="rounded-xl border bg-card p-8 text-center">
        <p className="font-medium">No homes found</p>
        <p className="mt-1 text-sm text-muted-foreground">Change the filters, or add a home.</p>
        <Link href="/dashboard/inventory/new" className={buttonVariants({ className: 'mt-4' })}>
          Add a home
        </Link>
      </div>
    )
  }

  return (
    <ul className="divide-y overflow-hidden rounded-xl border bg-card">
      {items.map((item) => (
        <li key={item.id}>
          <Link
            href={`/dashboard/inventory/${item.id}`}
            className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 gap-y-1 p-4 hover:bg-muted/40 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1.5fr)_minmax(0,1fr)_7rem] md:items-center"
          >
            <span className="min-w-0">
              <span className="block font-medium break-words">{join([item.unit_number, item.bedrooms ? `${formatNumber(item.bedrooms)} BHK` : null])}</span>
              <span className="block text-sm break-words text-muted-foreground">{join([item.project?.name, item.project?.city])}</span>
            </span>
            <span className="order-last col-span-2 text-sm text-muted-foreground md:order-none md:col-span-1">
              {join([area(item), item.tower?.name, item.floor_number !== null && `Floor ${item.floor_number}`, item.facing && `${item.facing} facing`])}
            </span>
            <span className="text-right md:text-left">
              <span className="block font-medium tabular-nums">{price(item)}</span>
              <span className="block text-sm text-muted-foreground">{item.listing ? (item.listing.status === 'active' ? formatListingType(item.listing.listing_type) : 'Listing not live') : 'Not listed'}</span>
            </span>
            <span className="col-span-2 md:col-span-1 md:text-right">
              <InventoryStatusBadge status={item.status} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
