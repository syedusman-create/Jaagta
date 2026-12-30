import 'server-only'

import { rows, session } from '@/lib/session'
import { noon, startOf, today } from '@/lib/time'
import { VISIT, type Patient, type Visit } from '@/lib/types'

/** 2027-01, this month unless a proper one is asked for */
export const monthOf = (asked?: string) => (asked && /^20\d{2}-(0[1-9]|1[0-2])$/.test(asked) && asked <= today().slice(0, 7) ? asked : today().slice(0, 7))
export function otherMonth(month: string, by: number) {
  const [year, number] = month.split('-').map(Number) as [number, number]
  return new Date(Date.UTC(year, number - 1 + by, 15)).toISOString().slice(0, 7)
}
export const monthName = (month: string) => new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(noon(`${month}-15`))

/** What was paid in a month, and everything still owed. The database shows a professional only their own patients. */
export async function monthMoney(month: string) {
  const { backend, professionals } = await session()
  const [paidResult, owedResult] = await Promise.all([
    backend.from('visits').select(VISIT).gte('paid_at', startOf(`${month}-01`)).lt('paid_at', startOf(`${otherMonth(month, 1)}-01`)).gt('fee', 0).order('paid_at', { ascending: false }).limit(1000),
    backend.from('visits').select(VISIT).in('status', ['done', 'missed', 'late']).is('paid_at', null).gt('fee', 0).order('starts_at', { ascending: false }).limit(500),
  ])
  const paid = rows<Visit>(paidResult)
  const owed = rows<Visit>(owedResult)
  const ids = [...new Set([...paid, ...owed].map((one) => one.patient_id))]
  // In parts: hundreds of ids make an address too long
  const names: Patient[] = []
  for (let from = 0; from < ids.length; from += 80) names.push(...rows<Patient>(await backend.from('patients').select('id, name').in('id', ids.slice(from, from + 80))))
  return { paid, owed, professionals, cut: paid.length === 1000, patients: new Map(names.map((one) => [one.id, one.name])) }
}
