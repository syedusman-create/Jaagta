'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'

import { createListing, updateListing } from '@/app/dashboard/inventory/actions'
import { Button } from '@/components/ui/button'
import type { Listing } from '@/lib/crm/inventory/types'

const field = 'mt-1.5 block h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring'

export function ListingEditor({ unitId, listing }: { unitId: string; listing: Listing | null }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null)
  const [type, setType] = useState<string>(listing?.listing_type ?? 'resale')
  const rental = type === 'rent' || type === 'lease'

  return (
    <form
      key={listing?.id ?? 'new'}
      onSubmit={(event) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        startTransition(async () => {
          setResult(listing ? await updateListing(listing.id, unitId, data) : await createListing(unitId, data))
          router.refresh()
        })
      }}
      className="space-y-5 rounded-xl border bg-card p-5"
    >
      <div>
        <h2 className="text-lg font-semibold">Listing</h2>
        <p className="text-sm text-muted-foreground">What buyers are offered. An active listing can appear on your website.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium">
          For
          <select name="listing_type" value={type} onChange={(event) => setType(event.target.value)} className={field}>
            <option value="primary_sale">New sale</option>
            <option value="resale">Resale</option>
            <option value="rent">Rent</option>
            <option value="lease">Lease</option>
          </select>
        </label>
        <label className="block text-sm font-medium">
          Status
          <select name="listing_status" defaultValue={listing?.status ?? 'active'} className={field}>
            <option value="draft">Draft</option>
            <option value="active">Active</option>
            <option value="reserved">Reserved</option>
            <option value="under_offer">Under offer</option>
            <option value="closed">Closed</option>
            <option value="expired">Expired</option>
            <option value="withdrawn">Withdrawn</option>
          </select>
        </label>
        {/* Hidden, not removed: an unmounted field would be saved as empty */}
        <label className={`text-sm font-medium ${rental ? 'hidden' : 'block'}`}>
          Asking price (₹)
          <input name="listing_asking_price" type="number" min={0} step="any" defaultValue={listing?.asking_price ?? ''} className={field} />
        </label>
        <label className={`text-sm font-medium ${rental ? 'block' : 'hidden'}`}>
          Rent a month (₹)
          <input name="rent_amount" type="number" min={0} step="any" defaultValue={listing?.rent_amount ?? ''} className={field} />
        </label>
        <label className={`text-sm font-medium ${rental ? 'block' : 'hidden'}`}>
          Deposit (₹)
          <input name="deposit_amount" type="number" min={0} step="any" defaultValue={listing?.deposit_amount ?? ''} className={field} />
        </label>
        <label className="block text-sm font-medium">
          Maintenance (₹)
          <input name="maintenance_amount" type="number" min={0} step="any" defaultValue={listing?.maintenance_amount ?? ''} className={field} />
        </label>
        <label className="block text-sm font-medium">
          Furnishing
          <select name="furnishing" defaultValue={listing?.furnishing ?? ''} className={field}>
            <option value="">Not specified</option>
            <option value="unfurnished">Unfurnished</option>
            <option value="semi_furnished">Semi-furnished</option>
            <option value="fully_furnished">Fully furnished</option>
          </select>
        </label>
        <label className="block text-sm font-medium">
          Available from
          <input name="available_from" type="date" defaultValue={listing?.available_from ?? ''} className={field} />
        </label>
        <label className="block text-sm font-medium">
          Listing ends
          <input name="expires_at" type="date" defaultValue={listing?.expires_at?.slice(0, 10) ?? ''} className={field} />
        </label>
      </div>

      <label className="block text-sm font-medium">
        Description
        <textarea name="description" rows={4} defaultValue={listing?.description ?? ''} className={`${field} h-auto py-2`} />
      </label>

      <label className="flex items-center gap-3 text-sm font-medium">
        <input type="checkbox" name="show_on_website" defaultChecked={listing?.show_on_website ?? true} className="size-5 accent-[var(--action)]" />
        Show on my website
      </label>
      <label className="flex items-center gap-3 text-sm font-medium">
        <input type="checkbox" name="is_featured" defaultChecked={listing?.is_featured ?? false} className="size-5 accent-[var(--action)]" />
        Put it first on my website
      </label>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? 'Saving…' : listing ? 'Save listing' : 'Add listing'}
        </Button>
        {result ? (
          <p role="status" className={`text-sm font-medium ${result.ok ? '' : 'text-destructive'}`}>
            {result.message}
          </p>
        ) : null}
      </div>
    </form>
  )
}
