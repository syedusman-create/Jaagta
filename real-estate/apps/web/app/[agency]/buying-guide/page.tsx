import type { Metadata } from 'next'
import Link from 'next/link'

import { BuyingSteps } from '@/components/site/buying-steps'
import { CostCalculator } from '@/components/site/cost-calculator'
import { Facts } from '@/components/site/facts'
import { pageOf } from '@/lib/links'
import { CHECKED, inKarnataka } from '@/lib/site/costs'
import { leaveSite, readSite } from '@/lib/site/read'
import { cityOf, found, pageFacts } from '@/lib/site/seo'
import { usualPrice } from '@/lib/site/types'

type Props = { params: Promise<{ agency: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const site = await readSite((await params).agency)
  if (!site) return {}
  const city = cityOf([...site.homes, ...site.projects])
  return found(site, { inside: '/buying-guide', title: `How to buy a home${city ? ` in ${city}` : ''}: steps, costs and papers | ${site.name}`, description: 'The steps from budget to keys, the taxes and fees on top of the price, the papers to check, and a loan calculator.' })
}

const heading = 'text-3xl font-bold tracking-[-0.03em] text-balance sm:text-4xl'

export default async function BuyingGuidePage({ params }: Props) {
  const { agency } = await params
  const site = await readSite(agency)
  if (!site) return leaveSite(agency, '/buying-guide')
  const base = pageOf(site.slug)
  const city = cityOf([...site.homes, ...site.projects])
  const karnataka = inKarnataka(city)
  const costs = [
    ['GST', '5% on a home that is still being built. 1% if it costs up to ₹45 lakh and is small enough to count as affordable. None on a finished home with an occupancy certificate.'],
    ...(karnataka ? [
      ['Stamp duty', '5% above ₹45 lakh, 3% from ₹20 lakh to ₹45 lakh, and 2% below that. A cess and a surcharge add about 0.6% of the price to the 5%.'],
      ['Registration fee', '2%. It was 1% until the end of August 2025, so older guides show less.'],
    ] : [['Stamp duty and registration', 'Each state sets its own rates. Look them up on the website of your state’s registration department.']]),
    ['The builder’s other charges', 'Parking, club membership, floor and corner charges, power and water connections, and a maintenance deposit. Ask for all of them in writing before you book.'],
    ['Around the loan', 'The bank’s processing fee, and your lawyer’s fee for reading the papers.'],
  ]
  const papers = [
    ['RERA registration', 'Search the number on the RERA website of your state. It shows the approved plans, the promised date and any complaints.'],
    ['Title of the land', 'Who owns the land, and an encumbrance certificate that shows loans or claims on it.'],
    ['Approved plan', 'The plan passed by the authority, to compare with what the builder shows you.'],
    ['Agreement for sale', 'The carpet area, the full price, the payment dates, the handover date and what you get if it is late.'],
    ['Occupancy certificate', 'For a finished home. Without it, the building is not cleared for people to live in.'],
    ['For a resale home', 'The seller’s sale deed, paid tax receipts, and a letter from the bank if the seller still has a loan.'],
  ]
  const table = (rows: string[][]) => <dl className="mt-8 border-t border-brand-navy/15">{rows.map(([name, text]) => <div key={name} className="grid gap-x-10 gap-y-1 border-b border-brand-navy/15 py-5 md:grid-cols-[1fr_2fr]"><dt className="text-lg font-bold">{name}</dt><dd className="max-w-2xl leading-7 text-brand-navy/80">{text}</dd></div>)}</dl>

  return (
    <main className="mx-auto max-w-7xl space-y-16 px-5 py-10 sm:space-y-24 sm:px-8 sm:py-16">
      <Facts facts={pageFacts(site, 'Buying guide', '/buying-guide')} />
      <section>
        <h1 className="max-w-4xl text-4xl font-bold tracking-[-0.035em] text-balance sm:text-6xl">How to buy a home{city ? ` in ${city}` : ''}</h1>
        <p className="mt-4 mb-12 max-w-2xl text-lg leading-8 text-brand-navy/80">The steps, the costs on top of the price, and the papers to check before you pay.</p>
        <BuyingSteps />
      </section>
      <section id="costs" className="scroll-mt-20"><h2 className={heading}>What you pay on top of the price</h2><p className="mt-3 leading-7 text-brand-navy/75">Rates as we found them in {CHECKED}. Governments change them, so confirm before you pay.</p>{table(costs)}</section>
      <section id="calculator" className="scroll-mt-20"><h2 className={`${heading} mb-8`}>Work out your own costs</h2><CostCalculator price={usualPrice(site)} karnataka={karnataka} /></section>
      <section id="papers" className="scroll-mt-20"><h2 className={heading}>Papers to check</h2><p className="mt-3 max-w-2xl leading-7 text-brand-navy/75">This is a general list, not legal advice. Have a property lawyer check the papers of the home you choose.</p>{table(papers)}</section>
      <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-5 rounded-2xl bg-brand-ivory p-6 sm:p-8">
        <div><h2 className="text-xl font-bold tracking-tight sm:text-2xl">Ask {site.name}</h2><p className="mt-1.5 max-w-xl leading-7 text-brand-navy/80">Tell us your budget and what you are looking for, and we call you.</p></div>
        <Link href={`${base}#enquiry`} className="inline-flex h-12 items-center rounded-lg bg-action px-6 font-semibold text-white! hover:bg-action-hover">Enquire now</Link>
      </div>
    </main>
  )
}
