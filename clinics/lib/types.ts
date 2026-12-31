export type Place = 'clinic' | 'home'
export type Role = 'owner' | 'professional' | 'reception'
export type VisitStatus = 'booked' | 'unplaced' | 'done' | 'missed' | 'cancelled' | 'late'

export type Practice = {
  id: string; slug: string; name: string; tagline: string | null; about: string | null; phone: string | null; clinic_address: string | null; area: string | null; city: string | null; arrival: string | null; home_areas: string[]
  upi_id: string | null; travel_minutes: number; notice_hours: number; late_hours: number; is_published: boolean
}
export type Member = { id: string; practice_id: string; full_name: string; email: string | null; phone: string | null; role: Role; is_active: boolean }
export type Professional = {
  id: string; member_id: string | null; name: string; title: string; qualifications: string; registration: string
  practising_since: number | null; languages: string; treats: string[]; story: string; experience: string[]; is_active: boolean
}
export type Service = { id: string; name: string; about: string; minutes: number; clinic_fee: number | null; home_fee: number | null; is_first_visit: boolean; is_active: boolean }
export type Hours = { id: string; professional_id: string; weekday: number; place: Place; starts: number; ends: number }
export type Patient = { id: string; name: string; phone: string; address: string | null; area: string | null; home_notes: string | null; link: string; created_at: string }
export type Plan = {
  id: string; patient_id: string; professional_id: string; title: string; goal: string; place: Place; minutes: number; fee: number; visits: number
  weekdays: number[]; every_weeks: number; starts: number; first_day: string; pay: 'each' | 'advance'
  status: 'sent' | 'changes' | 'accepted' | 'closed' | 'withdrawn'; patient_message: string | null; closing_advice: string | null; created_at: string
}
export type Visit = {
  id: string; patient_id: string; professional_id: string; plan_id: string | null; number: number | null; title: string; reason: string | null; place: Place
  minutes: number; fee: number; starts_at: string | null; status: VisitStatus; booked_online: boolean; started_at: string | null
  code_matched: boolean | null; paid_at: string | null; paid_by: string | null; receipt: number | null; reminded_at: string | null
}
export type Topic = { id: string; slug: string; name: string; summary: string; about: string; steps: string[]; urgent: string; is_shown: boolean; position: number }
export type Question = { id: string; question: string; answer: string }
export type Picture = { id: string; professional_id: string | null; caption: string; width: number; height: number }
export type Health = { patient_id: string; conditions: string; medicines: string; allergies: string; other: string; contact: string; from_patient: boolean; updated_at: string }
export type Exercise = { id: string; name: string; how: string; often: string; video: string | null; is_active: boolean }
export type Note = { visit_id: string; note: string; advice: string; score: number | null; written_at: string }

export const PLACE: Record<Place, string> = { clinic: 'At the clinic', home: 'At home' }
export const ROLE: Record<Role, string> = { owner: 'Owner', professional: 'Professional', reception: 'Reception' }
export const PAID: Record<string, string> = { upi: 'UPI', cash: 'cash', card: 'card', other: 'another way' }
export const STATUS: Record<VisitStatus, string> = {
  booked: 'Booked', unplaced: 'Needs a time', done: 'Done', missed: 'Patient was not there', cancelled: 'Cancelled', late: 'Cancelled late',
}
export const rupees = (amount: number) => (amount ? `₹${amount.toLocaleString('en-IN')}` : 'Free')
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
/** Used up, so it has to be paid */
export const counts = (status: VisitStatus) => status === 'done' || status === 'missed' || status === 'late'

export const phoneDigits = (phone: string) => (phone.startsWith('+') ? phone.slice(1) : phone.length === 10 ? `91${phone}` : phone)
export const whatsapp = (phone: string, text: string) => `https://wa.me/${phoneDigits(phone.replace(/[^\d+]/g, ''))}?text=${encodeURIComponent(text)}`
export const map = (address: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`

// The team can't read a visit's code, so select these and never '*'
export const VISIT = 'id, practice_id, patient_id, professional_id, plan_id, number, title, reason, place, minutes, fee, starts_at, status, booked_online, started_at, code_matched, paid_at, paid_by, receipt, reminded_at, created_at'
