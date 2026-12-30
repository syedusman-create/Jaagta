// Servers run in UTC; every day and time here is India's.
const zone = 'Asia/Kolkata'
const show = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat('en-IN', { timeZone: zone, ...options })
  return (at: string | Date) => format.format(new Date(at))
}

/** 4:30 pm */
const hourMinute = show({ hour: 'numeric', minute: '2-digit' })
// Never breaks between the time and am or pm
export const clock = (at: string | Date) => hourMinute(at).replace(/\s/g, '\u00a0')
/** Mon, 5 Jan */
export const shortDay = show({ weekday: 'short', day: 'numeric', month: 'short' })
/** Monday, 5 January */
export const longDay = show({ weekday: 'long', day: 'numeric', month: 'long' })
export const when = (at: string | Date) => `${shortDay(at)}, ${clock(at)}`

/** 2027-01-05 */
export const dayOf = (at: string | Date) => new Intl.DateTimeFormat('en-CA', { timeZone: zone }).format(new Date(at))
export const today = () => dayOf(new Date())
/** Noon, so that showing the day in any format keeps the day */
export const noon = (day: string) => new Date(`${day}T12:00:00+05:30`)
export const startOf = (day: string) => new Date(`${day}T00:00:00+05:30`).toISOString()
export const at = (day: string, minute: number) => new Date(`${day}T${fromMinutes(minute)}:00+05:30`).toISOString()
export const addDays = (day: string, days: number) => dayOf(new Date(noon(day).getTime() + days * 86_400_000))
/** 1 is Monday */
export const weekdayOf = (day: string) => noon(day).getUTCDay() || 7
export const isDay = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(noon(value).getTime()) && dayOf(noon(value)) === value

/** 540 becomes 09:00, as time fields want it */
export const fromMinutes = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
export function toMinutes(value: string) {
  const [, hour, minute] = value.match(/^(\d{1,2}):(\d{2})$/) ?? []
  return hour === undefined ? Number.NaN : Number(hour) * 60 + Number(minute)
}
/** 540 becomes 9:00 am */
export const minuteClock = (minutes: number) => clock(at('2027-01-04', minutes % 1440))

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const
export const weekdayName = (weekday: number) => WEEKDAYS[weekday - 1] ?? ''
