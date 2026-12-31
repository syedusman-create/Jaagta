import type { Place, VisitStatus } from '@/lib/types'

/** What practice_page() gives a visitor */
export type PracticePage = {
  name: string; slug: string; tagline: string | null; about: string | null; phone: string | null; clinic_address: string | null; area: string | null; city: string | null; arrival: string | null; home_areas: string[]; late_hours: number
  topics: { slug: string; name: string; summary: string; about: string; steps: string[]; urgent: string }[]
  questions: { question: string; answer: string }[]
  pictures: { id: string; caption: string; width: number; height: number }[]
  professionals: {
    id: string; name: string; title: string; qualifications: string; registration: string; practising_since: number | null; languages: string; treats: string[]; story: string; experience: string[]; portrait: string | null
    hours: { weekday: number; place: Place; starts: number; ends: number }[]
  }[]
  services: { id: string; name: string; about: string; minutes: number; clinic_fee: number | null; home_fee: number | null; is_first_visit: boolean }[]
}

export type PatientVisit = {
  id: string; plan_id: string | null; number: number | null; title: string; place: Place; minutes: number; fee: number; starts_at: string | null; status: VisitStatus
  paid: boolean; paid_at: string | null; paid_by: string | null; receipt: number | null; professional_title: string; registration: string; started: boolean; professional: string; advice: string | null; score: number | null; code: string | null
}
export type PatientPlan = {
  id: string; title: string; goal: string; place: Place; minutes: number; fee: number; visits: number; pay: 'each' | 'advance'; status: 'sent' | 'changes' | 'accepted' | 'closed'
  patient_message: string | null; closing_advice: string | null; professional: string; times: { number: number; starts_at: string; is_free: boolean }[] | null
}
/** What patient_page() gives someone holding the link */
export type PatientPage = {
  name: string
  practice: { name: string; slug: string | null; phone: string | null; clinic_address: string | null; arrival: string | null; upi_id: string | null; late_hours: number }
  has_health: boolean
  exercises: { id: string; name: string; how: string; often: string; video: string | null; days: string[] }[]
  visits: PatientVisit[]
  plans: PatientPlan[]
}
