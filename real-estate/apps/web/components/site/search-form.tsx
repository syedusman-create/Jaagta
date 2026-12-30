'use client'

import Form from 'next/form'
import { useRef, useState } from 'react'

import { BUDGETS, formatPrice, type HomeSearch } from '@/lib/site/types'

type Props = { base: string; areas: string[]; both: boolean; search?: HomeSearch; instant?: boolean }
const select = 'mt-1 block h-12 w-full rounded-lg border border-brand-navy/20 bg-white px-3 text-base font-medium text-brand-navy outline-none focus-visible:border-brand-gold-dark focus-visible:ring-2 focus-visible:ring-brand-gold/40'

/** Goes to an address that can be shared. On the list it searches as soon as something is chosen. */
export function SearchForm({ base, areas, both, search, instant = false }: Props) {
  const form = useRef<HTMLFormElement>(null)
  const [deal, setDeal] = useState<string>(search?.deal ?? '')
  const changed = () => { if (instant) requestAnimationFrame(() => form.current?.requestSubmit()) }

  return (
    <Form ref={form} action={`${base}/homes`} scroll={!instant} className="grid grid-cols-2 items-end gap-3 text-sm font-semibold text-brand-navy lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none">
      {both ? (
        <label>Buy or rent
          <select name="deal" value={deal} onChange={(event) => { setDeal(event.target.value); changed() }} className={select}><option value="">Either</option><option value="buy">Buy</option><option value="rent">Rent</option></select>
        </label>
      ) : null}
      {areas.length > 1 ? (
        <label>Area
          <select name="area" defaultValue={search?.area ?? ''} onChange={changed} className={select}><option value="">Any area</option>{areas.map((area) => <option key={area}>{area}</option>)}</select>
        </label>
      ) : null}
      <label>Bedrooms
        <select name="bhk" defaultValue={search?.bhk ?? ''} onChange={changed} className={select}><option value="">Any</option><option value="1">1 BHK</option><option value="2">2 BHK</option><option value="3">3 BHK</option><option value="4">4 BHK or more</option></select>
      </label>
      {deal === 'buy' || deal === 'rent' ? (
        <label key={deal}>Up to
          <select name="budget" defaultValue={search?.deal === deal ? search.budget : ''} onChange={changed} className={select}><option value="">Any price</option>{BUDGETS[deal].map((value) => <option key={value} value={value}>{formatPrice(value)}{deal === 'rent' ? ' a month' : ''}</option>)}</select>
        </label>
      ) : null}
      {instant ? (
        <label>Order
          <select name="sort" defaultValue={search?.sort ?? ''} onChange={changed} className={select}><option value="">Our choice</option><option value="new">Newest</option><option value="low">Lowest price</option><option value="high">Highest price</option></select>
        </label>
      ) : null}
      <button type="submit" className={instant ? 'sr-only focus:not-sr-only' : 'col-span-2 h-12 rounded-lg bg-action px-6 text-base text-white hover:bg-action-hover lg:col-span-1'}>Search homes</button>
    </Form>
  )
}
