import { SettingsTabs } from '@/components/app/settings-tabs'
import { PageTitle } from '@/components/ui/fields'
import { session } from '@/lib/session'

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const { isOwner } = await session()
  return (
    <div className="space-y-6">
      <PageTitle title="Settings" />
      <SettingsTabs owner={isOwner} />
      {children}
    </div>
  )
}
