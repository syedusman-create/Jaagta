import { ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'

import { buttonVariants } from '@/components/ui/button'
import { Empty, PageTitle, Section } from '@/components/ui/fields'
import { monthMoney, monthName, monthOf, otherMonth } from '@/lib/money'
import { shortDay } from '@/lib/time'
import { count, PAID, rupees } from '@/lib/types'

export default async function MoneyPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const month = monthOf((await searchParams).month)
  const { paid, owed, patients, professionals, cut } = await monthMoney(month)
  const sum = (list: { fee: number }[]) => list.reduce((total, one) => total + one.fee, 0)
  const ways = Object.entries(Object.groupBy(paid, (one) => one.paid_by ?? 'other')).map(([way, list]) => ({ way, total: sum(list!) })).sort((a, b) => b.total - a.total)
  const people = professionals.map((one) => ({ name: one.name, total: sum(paid.filter((visit) => visit.professional_id === one.id)) })).filter((one) => one.total)
  const isNow = month === monthOf()

  return (
    <div className="space-y-6">
      <PageTitle title="Money" aside={
        <div className="flex items-center gap-2">
          <Link href={`/dashboard/money?month=${otherMonth(month, -1)}`} aria-label="The month before" className={buttonVariants({ variant: 'outline', size: 'icon-lg' })}><ChevronLeft /></Link>
          {isNow ? null : <Link href={`/dashboard/money?month=${otherMonth(month, 1)}`} aria-label="The month after" className={buttonVariants({ variant: 'outline', size: 'icon-lg' })}><ChevronRight /></Link>}
          {paid.length ? <a href={`/dashboard/money/download?month=${month}`} className={buttonVariants({ variant: 'outline', size: 'lg' })}>Download for Excel</a> : null}
        </div>
      }>{monthName(month)}</PageTitle>

      {cut ? <p role="alert" className="rounded-xl border border-brand-gold bg-accent/50 p-4 text-sm">There are more than 1,000 payments this month, so these totals are too low.</p> : null}

      <dl className="grid gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-3">
        {[['Received', sum(paid) ? rupees(sum(paid)) : '₹0', count(paid.length, 'visit')], ['Not paid yet', sum(owed) ? rupees(sum(owed)) : '₹0', `${count(owed.length, 'visit')}, from any month`], ['Average visit', paid.length ? rupees(Math.round(sum(paid) / paid.length)) : '₹0', 'Of those paid']].map(([label, value, about]) => (
          <div key={label} className="bg-card p-4 sm:p-5"><dt className="text-sm text-muted-foreground">{label}</dt><dd className="mt-1 text-2xl font-bold tracking-tight tabular-nums">{value}</dd><dd className="text-sm text-muted-foreground">{about}</dd></div>
        ))}
      </dl>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Section title="Received" about="By the day it was paid. You mark payments on the visit.">
          {paid.length ? <ul className="divide-y">{paid.map((visit) => <li key={visit.id}><Link href={`/dashboard/visits/${visit.id}`} className="flex justify-between gap-4 px-4 py-3 text-sm leading-6 hover:bg-muted/60 sm:px-5"><span className="min-w-0"><strong className="font-semibold">{patients.get(visit.patient_id) ?? 'Patient'}</strong><span className="block text-muted-foreground">{shortDay(visit.paid_at!)}, {visit.title}{visit.receipt ? `, receipt ${visit.receipt}` : ''}</span></span><span className="text-right"><span className="block font-semibold tabular-nums">{rupees(visit.fee)}</span><span className="text-muted-foreground">{PAID[visit.paid_by ?? 'other']}</span></span></Link></li>)}</ul> : <Empty>No payments are marked in this month.</Empty>}
        </Section>
        <div className="space-y-6">
          {ways.length ? <Section title="How they paid"><ul className="divide-y">{ways.map((one) => <li key={one.way} className="flex justify-between px-4 py-3 text-sm first-letter:uppercase sm:px-5"><span className="first-letter:uppercase">{PAID[one.way]}</span><span className="font-semibold tabular-nums">{rupees(one.total)}</span></li>)}</ul></Section> : null}
          {people.length > 1 ? <Section title="By professional"><ul className="divide-y">{people.map((one) => <li key={one.name} className="flex justify-between px-4 py-3 text-sm sm:px-5"><span>{one.name}</span><span className="font-semibold tabular-nums">{rupees(one.total)}</span></li>)}</ul></Section> : null}
          {owed.length ? <Section title="Not paid yet"><ul className="divide-y">{owed.slice(0, 30).map((visit) => <li key={visit.id}><Link href={`/dashboard/visits/${visit.id}`} className="flex justify-between gap-4 px-4 py-3 text-sm leading-6 hover:bg-muted/60 sm:px-5"><span><strong className="font-semibold">{patients.get(visit.patient_id) ?? 'Patient'}</strong><span className="block text-muted-foreground">{visit.starts_at ? shortDay(visit.starts_at) : ''}</span></span><span className="font-semibold tabular-nums">{rupees(visit.fee)}</span></Link></li>)}</ul></Section> : null}
        </div>
      </div>
    </div>
  )
}
