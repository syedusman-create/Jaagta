import Link from 'next/link'
import { notFound } from 'next/navigation'
import { can } from '@/lib/auth/access'
import { createClient } from '@/lib/backend/server'
import { DeleteProject } from '@/components/inventory/delete-project'
import { HomePhotos } from '@/components/inventory/home-photos'
import { ProjectDetail } from '@/components/inventory/project-detail'
import { ProjectConfigurations } from '@/components/inventory/project-configurations'

type Props = {
  params: Promise<{
    id: string
  }>
}

export default async function ProjectPage({
  params,
}: Props) {
  const { id } = await params
  const backend = await createClient()
  const canManage = await can('inventory.manage')

  const [
    projectResult,
    configurationsResult,
    unitsResult,
    photosResult,
  ] = await Promise.all([
    backend
      .from('projects')
      .select('*')
      .eq('id', id)
      .maybeSingle(),

    backend
      .from('project_configurations')
      .select('*')
      .eq('project_id', id)
      .order('configuration_name'),

    backend
      .from('units')
      .select('id, status')
      .eq('project_id', id),

    backend.from('project_photos').select('id, kind').eq('project_id', id).order('position').order('created_at'),
  ])

  if (projectResult.error) {
    throw new Error(
      projectResult.error.message,
    )
  }

  if (configurationsResult.error) {
    throw new Error(
      configurationsResult.error.message,
    )
  }

  if (unitsResult.error) {
    throw new Error(
      unitsResult.error.message,
    )
  }

  if (photosResult.error) throw new Error(photosResult.error.message)

  if (!projectResult.data) {
    notFound()
  }

  let developer = null

  if (projectResult.data.developer_id) {
    const {
      data,
      error,
    } = await backend
      .from('developers')
      .select('*')
      .eq(
        'id',
        projectResult.data.developer_id,
      )
      .maybeSingle()

    if (error) {
      throw new Error(error.message)
    }

    developer = data
  }

  const unitStatusCounts: Record<
    string,
    number
  > = {}

  for (const unit of unitsResult.data ?? []) {
    unitStatusCounts[unit.status] =
      (unitStatusCounts[unit.status] ?? 0) +
      1
  }

  return (
    <div className="space-y-8">
      <ProjectDetail
        canManage={canManage}
        project={{
          ...projectResult.data,
          developer,
        }}
        unitCount={
          unitsResult.data?.length ?? 0
        }
        configurationCount={
          configurationsResult.data
            ?.length ?? 0
        }
        unitStatusCounts={
          unitStatusCounts
        }
      />

      <HomePhotos of="project" ownerId={id} photos={photosResult.data ?? []} canManage={canManage} />

      <ProjectConfigurations
        canManage={canManage}
        projectId={id}
        configurations={
          configurationsResult.data ?? []
        }
      />

      <div>
        <Link
          href={`/dashboard/inventory?project=${id}`}
          className="inline-flex h-9 items-center justify-center rounded-md border px-4 text-sm font-medium hover:bg-muted"
        >
          View project inventory
        </Link>
      </div>

      {canManage ? <DeleteProject projectId={id} name={projectResult.data.name} /> : null}
    </div>
  )
}