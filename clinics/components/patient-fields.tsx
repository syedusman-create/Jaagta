import { Labelled } from '@/components/ui/fields'
import { Input } from '@/components/ui/input'
import type { Patient } from '@/lib/types'

export function PatientFields({ patient, areas }: { patient?: Patient; areas: string[] }) {
  // An area that has since left the list must not vanish on save
  const list = patient?.area && !areas.includes(patient.area) ? [...areas, patient.area] : areas
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Labelled label="Name"><Input name="name" required minLength={2} maxLength={80} autoComplete="off" defaultValue={patient?.name} /></Labelled>
        <Labelled label="Phone"><Input name="phone" type="tel" required autoComplete="off" defaultValue={patient?.phone} /></Labelled>
      </div>
      <Labelled label="Address" hint="Needed for home visits."><textarea name="address" rows={2} maxLength={400} defaultValue={patient?.address ?? ''} /></Labelled>
      <div className="grid gap-4 sm:grid-cols-2">
        {list.length ? (
          <Labelled label="Area">
            <select name="area" defaultValue={patient?.area ?? ''}><option value="">Not set</option>{list.map((area) => <option key={area}>{area}</option>)}</select>
          </Labelled>
        ) : null}
        <Labelled label="At the door" hint="Floor, lift, who will be home."><textarea name="home_notes" rows={2} maxLength={300} defaultValue={patient?.home_notes ?? ''} /></Labelled>
      </div>
    </>
  )
}
