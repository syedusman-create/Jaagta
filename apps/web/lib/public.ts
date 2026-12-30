import type { Place, VisitStatus } from '@/lib/types'

/** What practice_page() gives a visitor */
export type PracticePage = {
  name: string; slug: string; about: string | null; phone: string | null; clinic_address: string | null; home_areas: string[]; late_hours: number
  professionals: {
    id: string; name: string; title: string; qualifications: string; registration: string; practising_since: number | null; languages: string; treats: string[]
    hours: { weekday: number; place: Place; starts: number; ends: number }[]
  }[]
  services: { id: string; name: string; about: string; minutes: number; clinic_fee: number | null; home_fee: number | null; is_first_visit: boolean }[]
}

export type PatientVisit = {
  id: string; plan_id: string | null; number: number | null; title: string; place: Place; minutes: number; fee: number; starts_at: string | null; status: VisitStatus
  paid: boolean; started: boolean; professional: string; advice: string | null; score: number | null; code: string | null
}
export type PatientPlan = {
  id: string; title: string; goal: string; place: Place; minutes: number; fee: number; visits: number; pay: 'each' | 'advance'; status: 'sent' | 'changes' | 'accepted' | 'closed'
  patient_message: string | null; closing_advice: string | null; professional: string; times: { number: number; starts_at: string; is_free: boolean }[] | null
}
/** What patient_page() gives someone holding the link */
export type PatientPage = {
  name: string
  practice: { name: string; slug: string | null; phone: string | null; clinic_address: string | null; upi_id: string | null; late_hours: number }
  visits: PatientVisit[]
  plans: PatientPlan[]
}
