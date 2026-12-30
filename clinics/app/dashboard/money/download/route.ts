import { monthMoney, monthOf } from '@/lib/money'
import { dayOf } from '@/lib/time'
import { PAID } from '@/lib/types'

// A cell that starts like a formula would run in Excel
const cell = (value: string | number) => {
  const text = typeof value === 'string' && /^[=+\-@\t\r]/.test(value) ? `'${value}` : String(value)
  return `"${text.replace(/"/g, '""')}"`
}

export async function GET(request: Request) {
  const month = monthOf(new URL(request.url).searchParams.get('month') ?? undefined)
  const { paid, patients, professionals } = await monthMoney(month)
  const who = new Map(professionals.map((one) => [one.id, one.name]))
  const lines = [
    ['Paid on', 'Receipt', 'Patient', 'Visit', 'Visit day', 'Professional', 'How', 'Rupees'],
    ...paid.toReversed().map((one) => [dayOf(one.paid_at!), one.receipt ?? '', patients.get(one.patient_id) ?? '', one.title, one.starts_at ? dayOf(one.starts_at) : '', who.get(one.professional_id) ?? '', PAID[one.paid_by ?? 'other']!, one.fee]),
  ]
  return new Response(`\ufeff${lines.map((line) => line.map(cell).join(',')).join('\r\n')}\r\n`, {
    headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="payments-${month}.csv"`, 'cache-control': 'private, no-store' },
  })
}
