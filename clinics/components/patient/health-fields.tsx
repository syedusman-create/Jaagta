import { Labelled } from '@/components/ui/fields'
import { Input } from '@/components/ui/input'
import type { Health } from '@/lib/types'

export function HealthFields({ health }: { health?: Health }) {
  return (
    <>
      <Labelled label="Illnesses and operations" hint="Such as diabetes, blood pressure, heart or lung problems, and past surgery."><textarea name="conditions" rows={3} maxLength={1000} defaultValue={health?.conditions} /></Labelled>
      <Labelled label="Medicines taken now"><textarea name="medicines" rows={2} maxLength={1000} defaultValue={health?.medicines} /></Labelled>
      <Labelled label="Allergies"><textarea name="allergies" rows={2} maxLength={600} defaultValue={health?.allergies} /></Labelled>
      <Labelled label="Anything else" hint="Pregnancy, a pacemaker, metal implants, or a recent fall."><textarea name="other" rows={2} maxLength={1000} defaultValue={health?.other} /></Labelled>
      <Labelled label="Who to call in an emergency" hint="A name and a phone number."><Input name="contact" maxLength={160} defaultValue={health?.contact} /></Labelled>
    </>
  )
}
