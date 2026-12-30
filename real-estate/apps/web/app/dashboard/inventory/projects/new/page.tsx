import { ProjectEditor } from '@/components/inventory/project-editor'
import { createClient } from '@/lib/backend/server'

export default async function NewProjectPage() {
  const backend = await createClient()
  const [developers, areas] = await Promise.all([backend.from('developers').select('*').order('name'), backend.from('locations').select('id, name').order('name')])
  if (developers.error || areas.error) throw new Error(developers.error?.message ?? areas.error?.message)

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Add project</h1>
      <ProjectEditor developers={developers.data ?? []} areas={areas.data ?? []} />
    </div>
  )
}
