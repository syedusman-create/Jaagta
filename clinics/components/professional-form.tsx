import { saveProfessional } from '@/app/dashboard/settings/actions'
import { Labelled } from '@/components/ui/fields'
import { Input } from '@/components/ui/input'
import { SaveForm } from '@/components/ui/save-form'
import type { Professional } from '@/lib/types'

export function ProfessionalForm({ professional }: { professional?: Professional }) {
  return (
    <SaveForm action={saveProfessional.bind(null, professional?.id ?? null)} submit={professional ? 'Save' : 'Add'}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Labelled label="Name"><Input name="name" required maxLength={120} defaultValue={professional?.name} /></Labelled>
        <Labelled label="Title"><Input name="title" maxLength={80} placeholder="Physiotherapist" defaultValue={professional?.title} /></Labelled>
        <Labelled label="Qualifications"><Input name="qualifications" maxLength={200} placeholder="BPT, MPT (Sports)" defaultValue={professional?.qualifications} /></Labelled>
        <Labelled label="Registration number"><Input name="registration" maxLength={80} defaultValue={professional?.registration} /></Labelled>
        <Labelled label="Practising since"><Input name="practising_since" type="number" min={1950} max={new Date().getFullYear()} placeholder="2015" defaultValue={professional?.practising_since ?? ''} /></Labelled>
        <Labelled label="Languages"><Input name="languages" maxLength={120} placeholder="English, Hindi, Kannada" defaultValue={professional?.languages} /></Labelled>
      </div>
      <Labelled label="What you treat" hint="One on each line. Facts only: the medical councils don’t allow claims such as “best”, patient reviews, or before and after pictures.">
        <textarea name="treats" rows={5} defaultValue={professional?.treats.join('\n')} placeholder={'Knee and back pain\nRecovery after surgery\nSports injuries'} />
      </Labelled>
      <Labelled label="In your own words" hint="Why you do this work, and how you treat people. Patients read this before they choose.">
        <textarea name="story" rows={5} maxLength={1500} defaultValue={professional?.story} />
      </Labelled>
      <Labelled label="Training and work" hint="One on each line: the years, a colon, then what and where.">
        <textarea name="experience" rows={4} defaultValue={professional?.experience.join('\n')} placeholder={'2018 to 2022: Physiotherapist, City Hospital\n2016: BPT, Rajiv Gandhi University'} />
      </Labelled>
    </SaveForm>
  )
}
