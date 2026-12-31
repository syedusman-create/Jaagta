import { AlertsSwitch } from '@/components/alerts/alerts-switch'
import { alertPublicKey } from '@/lib/alerts/send'
import { PasswordForm } from '@/components/password-form'
import { SignOut } from '@/components/sign-out'
import { ProfessionalForm } from '@/components/professional-form'
import { buttonVariants } from '@/components/ui/button'
import { Section } from '@/components/ui/fields'
import { JAAGTA } from '@/lib/links'
import { session } from '@/lib/session'
import { ROLE } from '@/lib/types'

export default async function AccountPage() {
  const { me, mine, isOwner } = await session()
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      {alertPublicKey ? <div className="lg:col-span-2"><AlertsSwitch publicKey={alertPublicKey} /></div> : null}
      <Section title={me.full_name} about={ROLE[me.role]}>
        <div className="space-y-4 p-4 sm:p-5">
          <p className="text-sm break-all text-muted-foreground">You sign in with {me.email}.</p>
          <div className="flex flex-wrap gap-2"><SignOut /><a href={JAAGTA} className={buttonVariants({ variant: 'outline', className: 'h-10 px-4' })}>Jaagta website</a></div>
        </div>
      </Section>
      <Section title="Password"><div className="p-4 sm:p-5"><PasswordForm /></div></Section>
      {mine && !isOwner ? <Section title="What patients see about you"><div className="p-4 sm:p-5"><ProfessionalForm professional={mine} /></div></Section> : null}
    </div>
  )
}
