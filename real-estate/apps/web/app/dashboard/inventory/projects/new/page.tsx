import { createClient } from '@/lib/backend/server'
import { ProjectEditor } from '@/components/inventory/project-editor'

export default async function NewProjectPage() {
  const backend = await createClient()

  const { data: developers, error } = await backend
    .from('developers')
    .select('*')
    .order('name')

  if (error) {
    throw new Error(error.message)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">
          Add project
        </h1>
      </div>

      <ProjectEditor developers={developers ?? []} />
    </div>
  )
}
