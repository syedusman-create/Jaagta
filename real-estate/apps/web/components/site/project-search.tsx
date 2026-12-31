import Form from 'next/form'

import { BUDGETS, formatPrice, type ProjectSearch as Search } from '@/lib/site/types'

const select = 'mt-1 block h-12 w-full rounded-lg border border-brand-navy/20 bg-white px-3 text-base font-medium text-brand-navy outline-none focus-visible:border-brand-gold-dark focus-visible:ring-2 focus-visible:ring-brand-gold/40'

/** Finds new projects by area, bedrooms and budget */
export function ProjectSearch({ base, areas, search }: { base: string; areas: string[]; search?: Search }) {
  return (
    <Form key={JSON.stringify(search)} action={`${base}/projects`} className="grid grid-cols-2 items-end gap-3 text-sm font-semibold text-brand-navy lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none">
      {areas.length > 1 ? (
        <label className="col-span-2 lg:col-span-1">Area
          <select name="area" defaultValue={search?.area ?? ''} className={select}><option value="">Any area</option>{areas.map((area) => <option key={area}>{area}</option>)}</select>
        </label>
      ) : null}
      <label>Bedrooms
        <select name="bhk" defaultValue={search?.bhk ?? ''} className={select}><option value="">Any</option><option value="1">1 BHK</option><option value="2">2 BHK</option><option value="3">3 BHK</option><option value="4">4 BHK or more</option></select>
      </label>
      <label>Budget up to
        <select name="budget" defaultValue={search?.budget ?? ''} className={select}><option value="">Any price</option>{BUDGETS.buy.map((value) => <option key={value} value={value}>{formatPrice(value)}</option>)}</select>
      </label>
      <button type="submit" className="col-span-2 h-12 rounded-lg bg-action px-6 text-base text-white hover:bg-action-hover lg:col-span-1">Search projects</button>
    </Form>
  )
}
