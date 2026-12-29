import { ImportWizard } from '@/components/imports/import-wizard'
import { createClient } from '@/lib/backend/server'

export default async function Page() {
  const backend = await createClient()
  const [{ data: user }, { data: people }] = await Promise.all([
    backend.auth.getUser(),
    backend.from('users').select('id, full_name').eq('is_active', true).order('full_name'),
  ])
  return <ImportWizard type="leads" people={people ?? []} me={user.user?.id} />
}
