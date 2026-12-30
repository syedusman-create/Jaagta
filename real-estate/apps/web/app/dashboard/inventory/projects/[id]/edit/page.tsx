import { notFound } from 'next/navigation'
import { createClient } from '@/lib/backend/server'
import { ProjectEditor } from '@/components/inventory/project-editor'

type Props = {
  params: Promise<{
    id: string
  }>
}

export default async function EditProjectPage({
  params,
}: Props) {
  const { id } = await params
  const backend = await createClient()

  const [
    projectResult,
    developersResult,
    areasResult,
  ] = await Promise.all([
    backend
      .from('projects')
      .select('*')
      .eq('id', id)
      .maybeSingle(),

    backend
      .from('developers')
      .select('*')
      .order('name'),

    backend.from('locations').select('id, name').order('name'),
  ])

  if (projectResult.error) {
    throw new Error(projectResult.error.message)
  }

  if (developersResult.error) {
    throw new Error(developersResult.error.message)
  }

  if (areasResult.error) throw new Error(areasResult.error.message)

  if (!projectResult.data) {
    notFound()
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">
          Edit project
        </h1>
      </div>

      <ProjectEditor
        project={projectResult.data}
        developers={developersResult.data ?? []}
        areas={areasResult.data ?? []}
      />
    </div>
  )
}