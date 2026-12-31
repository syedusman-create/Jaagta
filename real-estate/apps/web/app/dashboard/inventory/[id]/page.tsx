import { notFound } from 'next/navigation'
import { can } from '@/lib/auth/access'
import { createClient } from '@/lib/backend/server'
import { InventoryDetail } from '@/components/inventory/inventory-detail'
import { DeleteHome } from '@/components/inventory/delete-home'
import { HomePhotos } from '@/components/inventory/home-photos'
import { InventoryEditor } from '@/components/inventory/inventory-editor'
import { ListingEditor } from '@/components/inventory/listing-editor'

type Props = {
  params: Promise<{
    id: string
  }>
}

export default async function InventoryDetailPage({
  params,
}: Props) {
  const { id } = await params
  const backend = await createClient()
  const canManage = await can('inventory.manage')

  const {
    data: unit,
    error: unitError,
  } = await backend
    .from('units')
    .select('*')
    .eq('id', id)
    .maybeSingle()

  if (unitError) {
    throw new Error(unitError.message)
  }

  if (!unit) {
    notFound()
  }

  const [
    projectResult,
    configurationResult,
    listingResult,
    projectsResult,
    phasesResult,
    configurationsResult,
    developerResult,
    photosResult,
  ] = await Promise.all([
    backend
      .from('projects')
      .select('*')
      .eq('id', unit.project_id)
      .maybeSingle(),

    unit.configuration_id
      ? backend
          .from('project_configurations')
          .select('*')
          .eq(
            'id',
            unit.configuration_id,
          )
          .maybeSingle()
      : Promise.resolve({
          data: null,
          error: null,
        }),

    backend
      .from('listings')
      .select('*')
      .eq('unit_id', unit.id)
      .order('created_at', {
        ascending: false,
      })
      .limit(1)
      .maybeSingle(),

    backend
      .from('projects')
      .select('*')
      .order('name')
      .limit(500),

    backend
      .from('project_phases')
      .select('*')
      .eq(
        'project_id',
        unit.project_id,
      )
      .order('phase_number')
      .order('name')
      .limit(500),

    backend
      .from('project_configurations')
      .select('*')
      .eq(
        'project_id',
        unit.project_id,
      )
      .order('configuration_name')
      .limit(500),

    backend
      .from('projects')
      .select('developer_id')
      .eq('id', unit.project_id)
      .maybeSingle(),

    backend.from('home_photos').select('id, kind').eq('unit_id', unit.id).order('position').order('created_at'),
  ])

  if (
    projectResult.error ||
    configurationResult.error ||
    listingResult.error ||
    projectsResult.error ||
    phasesResult.error ||
    configurationsResult.error ||
    developerResult.error
  ) {
    throw new Error(
      projectResult.error?.message ??
        configurationResult.error?.message ??
        listingResult.error?.message ??
        projectsResult.error?.message ??
        phasesResult.error?.message ??
        configurationsResult.error?.message ??
        developerResult.error?.message ??
        'Unable to load inventory.',
    )
  }

  if (photosResult.error) throw new Error(photosResult.error.message)

  const phases =
    phasesResult.data ?? []

  const phaseIds = phases.map(
    (phase) => phase.id,
  )

  const {
    data: towers,
    error: towersError,
  } = phaseIds.length
    ? await backend
        .from('project_towers')
        .select('*')
        .in('phase_id', phaseIds)
        .order('name')
        .limit(500)
    : {
        data: [],
        error: null,
      }

  if (towersError) {
    throw new Error(towersError.message)
  }

  const project =
    projectResult.data

  const configuration =
    configurationResult.data

  const listing =
    listingResult.data

  const phase =
    phases.find(
      (item) => item.id === unit.phase_id,
    ) ?? null

  const tower =
    (towers ?? []).find(
      (item) => item.id === unit.tower_id,
    ) ?? null

  let developer = null

  if (
    developerResult.data?.developer_id
  ) {
    const {
      data,
      error,
    } = await backend
      .from('developers')
      .select('*')
      .eq(
        'id',
        developerResult.data.developer_id,
      )
      .maybeSingle()

    if (error) {
      throw new Error(error.message)
    }

    developer = data
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="mt-3">
          <h1 className="text-2xl font-semibold">
            Unit {unit.unit_number}
          </h1>

          <p className="text-sm text-muted-foreground">
            {project?.name ??
              'Inventory unit'}
          </p>
        </div>
      </div>

      <InventoryDetail
        unit={unit}
        project={project}
        developer={developer}
        configuration={configuration}
        phase={phase}
        tower={tower}
        listing={listing}
      />

      <HomePhotos ownerId={unit.id} photos={photosResult.data ?? []} canManage={canManage} />

      {canManage ? (<><ListingEditor unitId={unit.id} listing={listing} />

      <InventoryEditor
        unit={unit}
        projects={
          projectsResult.data ?? []
        }
        phases={phases}
        towers={towers ?? []}
        configurations={
          configurationsResult.data ?? []
        }
      />

      <DeleteHome unitId={unit.id} /></>) : null}
    </div>
  )
}