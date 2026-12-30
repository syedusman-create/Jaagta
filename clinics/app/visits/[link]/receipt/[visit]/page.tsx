import Link from 'next/link'
import { notFound } from 'next/navigation'

import { PrintButton } from '@/components/public/print-button'
import { createPublicClient } from '@/lib/backend/public'
import type { PatientPage } from '@/lib/public'
import { longDay, noon, dayOf } from '@/lib/time'
import { PAID, PLACE, rupees } from '@/lib/types'

export const dynamic = 'force-dynamic'
export const metadata = { title: { absolute: 'Receipt' }, robots: 'noindex, nofollow', referrer: 'no-referrer' as const }

const day = (at: string) => `${longDay(at)} ${noon(dayOf(at)).getUTCFullYear()}`

export default async function ReceiptPage({ params }: { params: Promise<{ link: string; visit: string }> }) {
  const { link, visit: id } = await params
  if (!/^[0-9a-f]{64}$/.test(link)) notFound()
  const { data, error } = await createPublicClient().rpc('patient_page', { p_link: link })
  if (error) throw new Error(error.message)
  const page = data as PatientPage | null
  const visit = page?.visits.find((one) => one.id === id)
  if (!page || !visit?.receipt || !visit.paid_at) notFound()
  const { practice } = page
  const lines = [
    ['Received from', page.name],
    ['For', `${visit.title}, ${visit.minutes} minutes, ${PLACE[visit.place].toLowerCase()}`],
    ['Date of the visit', visit.starts_at ? day(visit.starts_at) : 'Not set yet'],
    ['Treated by', [visit.professional, visit.professional_title].filter(Boolean).join(', ')],
    ['Registration number', visit.registration],
    ['Paid', `${day(visit.paid_at)}${visit.paid_by ? `, by ${PAID[visit.paid_by]}` : ''}`],
  ].filter(([, value]) => value)

  return (
    <main className="mx-auto max-w-xl px-4 py-8 print:max-w-none print:p-0">
      <div className="mb-6 flex items-center justify-between gap-4 print:hidden"><Link href={`/visits/${link}`} className="text-sm font-semibold text-brand-gold-dark hover:underline">Back to your visits</Link><PrintButton /></div>
      <article className="rounded-2xl border bg-card p-6 sm:p-9 print:border-0">
        <div className="flex flex-wrap justify-between gap-x-8 gap-y-2 border-b pb-6">
          <div><p className="text-xl font-bold">{practice.name}</p>{practice.clinic_address ? <p className="mt-1 max-w-xs text-sm leading-6 whitespace-pre-line text-muted-foreground">{practice.clinic_address}</p> : null}{practice.phone ? <p className="text-sm leading-6 text-muted-foreground">{practice.phone}</p> : null}</div>
          <div className="sm:text-right"><h1 className="text-xl">Receipt</h1><p className="mt-1 text-sm text-muted-foreground">No. {visit.receipt}</p></div>
        </div>
        <dl className="divide-y">{lines.map(([label, value]) => <div key={label} className="grid gap-x-4 py-3 text-sm leading-6 sm:grid-cols-[10rem_1fr]"><dt className="text-muted-foreground">{label}</dt><dd className="font-medium break-words">{value}</dd></div>)}</dl>
        <p className="flex justify-between border-t-2 border-brand-navy pt-4 text-xl font-bold"><span>Total</span><span>{rupees(visit.fee)}</span></p>
      </article>
    </main>
  )
}
