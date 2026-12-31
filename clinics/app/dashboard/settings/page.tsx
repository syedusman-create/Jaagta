import { pageOf } from '@/lib/links'
import { redirect } from 'next/navigation'

import { CopyLink } from '@/components/copy-link'
import { ProfessionalForm } from '@/components/professional-form'
import { Picture } from '@/components/public/picture'
import { PictureUpload } from '@/components/settings/picture-upload'
import { Labelled, Section } from '@/components/ui/fields'
import { Input } from '@/components/ui/input'
import { SaveForm } from '@/components/ui/save-form'
import { rows, session } from '@/lib/session'

import { publish, savePractice, setProfessionalActive } from './actions'

export default async function PageSettings() {
  const { backend, practice, professionals, isOwner } = await session()
  if (!isOwner) redirect('/dashboard/settings/hours')
  const portraits = new Map(rows<{ id: string; professional_id: string }>(await backend.from('pictures').select('id, professional_id').not('professional_id', 'is', null)).map((one) => [one.professional_id, one.id]))

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <div className="space-y-6">
        <Section title="The clinic">
          <div className="p-4 sm:p-5">
            <SaveForm action={savePractice.bind(null, practice.id)} submit="Save">
              <div className="grid gap-4 sm:grid-cols-2">
                <Labelled label="Name"><Input name="name" required maxLength={120} defaultValue={practice.name} /></Labelled>
                <Labelled label="Phone"><Input name="phone" type="tel" defaultValue={practice.phone ?? ''} /></Labelled>
              </div>
              <Labelled label="Address of your page" hint="Patients open it at this address. Changing it breaks links you have already shared."><Input name="slug" required maxLength={60} defaultValue={practice.slug} /></Labelled>
              <Labelled label="Headline" hint="The large line at the top of your page. Say what you do and where, in a few words."><Input name="tagline" maxLength={140} placeholder="Physiotherapy in Indiranagar, or at your home" defaultValue={practice.tagline ?? ''} /></Labelled>
              <Labelled label="About" hint="Two or three sentences: who you help, and how you work."><textarea name="about" rows={3} maxLength={600} defaultValue={practice.about ?? ''} /></Labelled>
              <Labelled label="Clinic address" hint="Leave it empty if you only visit patients at home."><textarea name="clinic_address" rows={2} maxLength={300} defaultValue={practice.clinic_address ?? ''} /></Labelled>
              <div className="grid gap-4 sm:grid-cols-2">
                <Labelled label="Area" hint="Where people nearby would search, such as Indiranagar."><Input name="area" maxLength={80} defaultValue={practice.area ?? ''} /></Labelled>
                <Labelled label="City"><Input name="city" maxLength={60} placeholder="Bengaluru" defaultValue={practice.city ?? ''} /></Labelled>
              </div>
              <Labelled label="Finding the clinic" hint="Landmark, floor, lift and parking."><textarea name="arrival" rows={2} maxLength={400} defaultValue={practice.arrival ?? ''} /></Labelled>
              <Labelled label="Areas you visit" hint="One on each line. Patients choose theirs when they book a home visit."><textarea name="home_areas" rows={3} defaultValue={practice.home_areas.join('\n')} /></Labelled>
              <Labelled label="UPI ID" hint="Shown to your patients for paying. The money goes straight to you."><Input name="upi_id" placeholder="name@bank" autoComplete="off" defaultValue={practice.upi_id ?? ''} /></Labelled>
              <div className="grid gap-4 sm:grid-cols-3">
                <Labelled label="Travel time" hint="Minutes kept free around a home visit."><Input name="travel_minutes" type="number" min={0} max={180} required defaultValue={practice.travel_minutes} /></Labelled>
                <Labelled label="Soonest booking" hint="Hours before a visit."><Input name="notice_hours" type="number" min={0} max={168} required defaultValue={practice.notice_hours} /></Labelled>
                <Labelled label="Late cancelling" hint="Within this many hours, the visit counts as used."><Input name="late_hours" type="number" min={0} max={72} required defaultValue={practice.late_hours} /></Labelled>
              </div>
            </SaveForm>
          </div>
        </Section>

        {professionals.map((one) => (
          <Section key={one.id} title={one.name} about={one.is_active ? 'Shown on your page' : 'Not shown, and can’t be booked'}>
            <div className="space-y-5 p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-5">
                {portraits.get(one.id) ? <Picture id={portraits.get(one.id)!} alt={one.name} className="size-24 rounded-xl object-top" /> : null}
                <PictureUpload professional={one.id} label={portraits.get(one.id) ? 'Change the photo' : 'Add a photo'} longest={1200} />
              </div>
              <ProfessionalForm professional={one} />
              {professionals.length > 1 ? <SaveForm action={setProfessionalActive.bind(null, one.id, !one.is_active)} submit={one.is_active ? 'Stop bookings' : 'Take bookings again'} variant="outline" /> : null}
            </div>
          </Section>
        ))}
        <details className="rounded-xl border bg-card">
          <summary className="cursor-pointer px-4 py-3.5 font-semibold sm:px-5">Add a professional without a login</summary>
          <div className="border-t p-4 sm:p-5">
            <p className="mb-4 text-sm leading-6 text-muted-foreground">You and reception manage their diary. To give someone a login, invite them under Team.</p>
            <ProfessionalForm />
          </div>
        </details>
      </div>

      <Section title={practice.is_published ? 'Your page is online' : 'Your page is offline'} about={pageOf(practice.slug)}>
        <div className="space-y-4 p-4 sm:p-5">
          {practice.is_published ? (
            <>
              <CopyLink path={pageOf(practice.slug)} />
              <SaveForm action={publish.bind(null, false)} submit="Take it offline" variant="outline" confirm="New patients can’t book until you put it back. Patients you already have keep their own pages." />
            </>
          ) : (
            <>
              <p className="text-sm leading-6 text-muted-foreground">Fill in the clinic, yourself, a first visit and your hours. Then new patients can book.</p>
              <SaveForm action={publish.bind(null, true)} submit="Put it online" />
            </>
          )}
        </div>
      </Section>
    </div>
  )
}
