import Link from 'next/link'

import { addPatient } from '@/app/dashboard/actions'
import { PatientFields } from '@/components/patient-fields'
import { PageTitle } from '@/components/ui/fields'
import { SaveForm } from '@/components/ui/save-form'
import { session } from '@/lib/session'

export default async function NewPatientPage() {
  const { practice } = await session()
  return (
    <div className="max-w-2xl space-y-6">
      <Link href="/dashboard/patients" className="text-sm font-semibold text-brand-gold-dark hover:underline">Back to patients</Link>
      <PageTitle title="Add a patient">Ask them first if you may keep their details.</PageTitle>
      <div className="rounded-xl border bg-card p-4 sm:p-5">
        <SaveForm action={addPatient} submit="Add patient"><PatientFields areas={practice.home_areas} /></SaveForm>
      </div>
    </div>
  )
}
