import { redirect } from 'next/navigation'

import { saveAgency, saveProfile } from '@/app/dashboard/settings/actions'
import { AlertsSwitch } from '@/components/alerts/alerts-switch'
import { PasswordForm } from '@/components/password-form'
import { SettingsForm } from '@/components/settings-form'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { alertPublicKey } from '@/lib/alerts/send'
import { createClient } from '@/lib/backend/server'
import { sentence } from '@/lib/utils'

export default async function SettingsPage() {
  const backend = await createClient()
  const { data } = await backend.auth.getUser()
  if (!data.user) redirect('/login')

  const { data: profile, error } = await backend.from('users').select('full_name, phone, role, tenant_id').eq('id', data.user.id).maybeSingle()
  if (error) throw new Error(error.message)
  if (!profile) redirect('/unauthorized')
  const { data: agency, error: agencyError } = await backend.from('tenants').select('name').eq('id', profile.tenant_id).maybeSingle()
  if (agencyError) throw new Error(agencyError.message)

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-2xl font-semibold">Settings</h1>

      <Card>
        <CardHeader>
          <CardTitle>You</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            You sign in as {data.user.email}. Your role is {sentence(profile.role)}.
          </p>
          <SettingsForm action={saveProfile}>
            <label className="block space-y-2">
              <span className="text-sm font-medium">Your name</span>
              <Input name="full_name" required maxLength={120} defaultValue={profile.full_name} />
            </label>
            <label className="block space-y-2">
              <span className="text-sm font-medium">Phone</span>
              <Input name="phone" type="tel" maxLength={20} defaultValue={profile.phone ?? ''} />
            </label>
          </SettingsForm>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Password</CardTitle>
        </CardHeader>
        <CardContent>
          <PasswordForm />
        </CardContent>
      </Card>

      {alertPublicKey ? <AlertsSwitch publicKey={alertPublicKey} /> : null}

      {profile.role === 'admin' ? (
        <Card>
          <CardHeader>
            <CardTitle>Your agency</CardTitle>
          </CardHeader>
          <CardContent>
            <SettingsForm action={saveAgency}>
              <label className="block space-y-2">
                <span className="text-sm font-medium">Agency name</span>
                <Input name="name" required maxLength={120} defaultValue={agency?.name ?? ''} />
              </label>
              <p className="text-sm text-muted-foreground">Buyers see this name on your website.</p>
            </SettingsForm>
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
