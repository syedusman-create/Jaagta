import { redirect } from 'next/navigation'

import { Labelled, Section } from '@/components/ui/fields'
import { Input } from '@/components/ui/input'
import { SaveForm } from '@/components/ui/save-form'
import { rows, session } from '@/lib/session'
import { rupees, type Service } from '@/lib/types'

import { saveService, setServiceActive } from '../actions'

function ServiceForm({ service }: { service?: Service }) {
  return (
    <SaveForm action={saveService.bind(null, service?.id ?? null)} submit={service ? 'Save' : 'Add service'}>
      <Labelled label="Name"><Input name="name" required maxLength={80} placeholder="First assessment" defaultValue={service?.name} /></Labelled>
      <Labelled label="What happens" hint="Shown to patients."><textarea name="about" rows={2} maxLength={400} defaultValue={service?.about} /></Labelled>
      <div className="grid grid-cols-3 gap-3">
        <Labelled label="Minutes"><Input name="minutes" type="number" min={10} max={240} step={5} required defaultValue={service?.minutes ?? 45} /></Labelled>
        <Labelled label="Clinic, ₹"><Input name="clinic_fee" type="number" min={0} defaultValue={service?.clinic_fee ?? ''} /></Labelled>
        <Labelled label="Home, ₹"><Input name="home_fee" type="number" min={0} defaultValue={service?.home_fee ?? ''} /></Labelled>
      </div>
      <p className="text-xs leading-5 text-muted-foreground">Leave a fee empty if you don’t offer it there. Enter 0 if it is free.</p>
      <label className="flex items-start gap-3 text-sm leading-5"><input type="checkbox" name="is_first_visit" defaultChecked={service ? service.is_first_visit : true} className="mt-0.5" />New patients can book this on your page</label>
    </SaveForm>
  )
}

export default async function ServicesPage() {
  const { backend, isOwner } = await session()
  if (!isOwner) redirect('/dashboard/settings/hours')
  const services = rows<Service>(await backend.from('services').select('*').order('is_active', { ascending: false }).order('created_at'))

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <Section title="Your services">
        {services.length ? (
          <ul className="divide-y">
            {services.map((service) => (
              <li key={service.id}>
                <details>
                  <summary className="cursor-pointer list-none px-4 py-3.5 hover:bg-muted/60 sm:px-5 [&::-webkit-details-marker]:hidden">
                    <span className="flex justify-between gap-4 font-semibold">{service.name}<span className="text-sm font-semibold text-brand-gold-dark">Change</span></span>
                    <span className="block text-sm text-muted-foreground">
                      {service.minutes} minutes{service.clinic_fee !== null ? `, clinic ${rupees(service.clinic_fee)}` : ''}{service.home_fee !== null ? `, home ${rupees(service.home_fee)}` : ''}. {service.is_active ? (service.is_first_visit ? 'New patients can book it' : 'For patients you know') : 'Not offered'}
                    </span>
                  </summary>
                  <div className="space-y-5 border-t bg-muted/40 p-4 sm:p-5">
                    <ServiceForm service={service} />
                    <SaveForm action={setServiceActive.bind(null, service.id, !service.is_active)} submit={service.is_active ? 'Stop offering it' : 'Offer it again'} variant="outline" />
                  </div>
                </details>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-4 py-6 text-sm leading-6 text-muted-foreground sm:px-5">Start with the first visit, usually an assessment. After it, you decide how many visits a patient needs.</p>
        )}
      </Section>
      <Section title="Add a service"><div className="p-4 sm:p-5"><ServiceForm key={services.length} /></div></Section>
    </div>
  )
}
