'use client'

import { useState } from 'react'

import { CHECKED, gstOn, karnatakaFees, monthlyPayment } from '@/lib/site/costs'
import { formatPrice } from '@/lib/site/types'

function Slider({ label, shown, ...input }: { label: string; shown: string; min: number; max: number; step: number; value: number; onChange: (value: number) => void }) {
  return (
    <label className="block font-semibold"><span className="flex justify-between gap-4"><span>{label}</span><output className="tabular-nums">{shown}</output></span>
      <input type="range" {...input} aria-valuetext={shown} onChange={(event) => input.onChange(Number(event.target.value))} className="mt-2 h-8 w-full cursor-pointer accent-action" />
    </label>
  )
}

/** The monthly payment, and the taxes and fees on top of the price where we know the state's rates */
export function CostCalculator({ price: first, karnataka }: { price: number; karnataka: boolean }) {
  const [price, setPrice] = useState(first)
  const [own, setOwn] = useState(20)
  const [rate, setRate] = useState(8.5)
  const [years, setYears] = useState(20)
  const [building, setBuilding] = useState(true)
  const loan = price * (1 - own / 100)
  const fees = karnatakaFees(price)
  const extra: [string, number][] = [
    ...(building ? [['GST', gstOn(price)] as [string, number]] : []),
    ...(karnataka ? [['Stamp duty, with cess and surcharge', fees.stamp], ['Registration fee', fees.registration]] as [string, number][] : []),
  ]
  const total = extra.reduce((sum, [, value]) => sum + value, 0)

  return (
    <div className="grid overflow-hidden rounded-2xl border border-brand-navy/15 bg-white lg:grid-cols-2">
      <div className="space-y-5 p-6 sm:p-8">
        <Slider label="Price of the home" shown={formatPrice(price)} min={2_000_000} max={100_000_000} step={500_000} value={price} onChange={setPrice} />
        <Slider label="You pay yourself" shown={`${own}%, ${formatPrice(price - loan)}`} min={10} max={90} step={5} value={own} onChange={setOwn} />
        <Slider label="Interest a year" shown={`${rate}%`} min={6} max={13} step={0.1} value={rate} onChange={(value) => setRate(Math.round(value * 10) / 10)} />
        <Slider label="Years to repay" shown={`${years}`} min={5} max={30} step={1} value={years} onChange={setYears} />
        <label className="flex min-h-11 cursor-pointer items-center gap-3 font-semibold"><input type="checkbox" checked={building} onChange={(event) => setBuilding(event.target.checked)} className="size-5 accent-action" />The home is still being built</label>
      </div>
      <div className="bg-brand-navy p-6 text-white sm:p-8">
        <p className="text-white/80">You pay the bank each month</p>
        <p className="mt-1 text-4xl font-bold tracking-tight tabular-nums sm:text-5xl">₹{Math.round(monthlyPayment(loan, rate, years)).toLocaleString('en-IN')}</p>
        <p className="mt-1 text-white/80">on a loan of {formatPrice(loan)}</p>
        {extra.length ? (
          <><h3 className="mt-7 mb-3 border-t border-white/20 pt-5 font-semibold">On top of the price</h3>
          <dl>
            {extra.map(([label, value]) => <div key={label} className="flex justify-between gap-4 py-1.5"><dt className="text-white/80">{label}</dt><dd className="shrink-0 font-semibold tabular-nums">{formatPrice(value)}</dd></div>)}
            {extra.length > 1 ? <div className="mt-2 flex justify-between gap-4 border-t border-white/20 pt-3 text-lg font-bold"><dt>Together</dt><dd className="shrink-0 tabular-nums">{formatPrice(total)}</dd></div> : null}
          </dl></>
        ) : null}
        <p className="mt-6 text-sm leading-6 text-white/75">An estimate. 8.5% is only an example, so put in your bank’s rate. Tax rates as we found them in {CHECKED}. {karnataka ? 'Stamp duty is worked out on the price or the government’s value, whichever is higher. ' : 'Stamp duty and registration come on top, and each state sets its own. '}Parking, club and maintenance charges are extra.</p>
      </div>
    </div>
  )
}
