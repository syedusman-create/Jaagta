'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/backend/server'
import { NOT_CHANGED } from '@/lib/backend/messages'
import {
  createSlug,
  PROJECT_STATUSES,
  PROPERTY_CATEGORIES,
  PROPERTY_TYPES,
  type ProjectActionState,
  type ProjectStatus,
  type PropertyCategory,
  type PropertyType,
} from '@/lib/crm/inventory/project-types'

function text(
  formData: FormData,
  field: string,
) {
  return String(formData.get(field) ?? '').trim()
}

function nullableText(
  formData: FormData,
  field: string,
) {
  const value = text(formData, field)

  return value || null
}

/** One thing on each line */
function lines(formData: FormData, field: string, most: number) {
  return text(formData, field).split('\n').map((one) => one.trim().slice(0, 100)).filter(Boolean).slice(0, most)
}

/** The area and builder are typed by name; the database finds them or adds them. */
async function saveNames(backend: Awaited<ReturnType<typeof createClient>>, project: string, formData: FormData) {
  const { error } = await backend.rpc('set_project_names', { p_project: project, p_area: text(formData, 'area'), p_developer: text(formData, 'developer') })
  return error?.message ?? null
}

function nullableNumber(
  formData: FormData,
  field: string,
) {
  const value = text(formData, field)

  if (!value) {
    return null
  }

  const parsed = Number(value)

  return Number.isFinite(parsed) ? parsed : null
}

function nullableInteger(
  formData: FormData,
  field: string,
) {
  const value = text(formData, field)

  if (!value) {
    return null
  }

  const parsed = Number.parseInt(value, 10)

  return Number.isFinite(parsed) ? parsed : null
}

function getProjectEnums(formData: FormData) {
  const propertyCategory =
    text(formData, 'property_category') ||
    'primary_sale'

  const propertyType =
    text(formData, 'property_type') ||
    'apartment'

  const status =
    text(formData, 'status') ||
    'upcoming'

  if (
    !PROPERTY_CATEGORIES.includes(
      propertyCategory as PropertyCategory,
    )
  ) {
    return {
      error: 'Invalid property category.',
    } as const
  }

  if (
    !PROPERTY_TYPES.includes(
      propertyType as PropertyType,
    )
  ) {
    return {
      error: 'Invalid property type.',
    } as const
  }

  if (
    !PROJECT_STATUSES.includes(
      status as ProjectStatus,
    )
  ) {
    return {
      error: 'Invalid project status.',
    } as const
  }

  return {
    propertyCategory:
      propertyCategory as PropertyCategory,
    propertyType:
      propertyType as PropertyType,
    status: status as ProjectStatus,
  } as const
}

async function validateSlug(
  backend: Awaited<ReturnType<typeof createClient>>,
  slug: string,
  projectId?: string,
) {
  let query = backend
    .from('projects')
    .select('id')
    .eq('slug', slug)
    .limit(1)

  if (projectId) {
    query = query.neq('id', projectId)
  }

  const { data, error } = await query.maybeSingle()

  if (error) {
    return {
      error: error.message,
    }
  }

  if (data) {
    return {
      error: 'A project with this slug already exists.',
    }
  }

  return {
    error: null,
  }
}

export async function createProject(
  _previousState: ProjectActionState,
  formData: FormData,
): Promise<ProjectActionState> {
  try {
    const backend = await createClient()

    const name = text(formData, 'name')

    if (!name) {
      return {
        ok: false,
        message: 'Project name is required.',
      }
    }

    const slug = createSlug(
      text(formData, 'slug') || name,
    )

    if (!slug) {
      return {
        ok: false,
        message: 'A valid project slug is required.',
      }
    }

    const enumValues = getProjectEnums(formData)

    if ('error' in enumValues) {
      return {
        ok: false,
        message: enumValues.error,
      }
    }

    const slugValidation = await validateSlug(
      backend,
      slug,
    )

    if (slugValidation.error) {
      return {
        ok: false,
        message: slugValidation.error,
      }
    }

    const { data, error } = await backend
      .from('projects')
      .insert({
        name,
        slug,
        property_category:
          enumValues.propertyCategory,
        property_type:
          enumValues.propertyType,
        address_line_1: nullableText(
          formData,
          'address_line_1',
        ),
        address_line_2: nullableText(
          formData,
          'address_line_2',
        ),
        city: nullableText(formData, 'city'),
        state: nullableText(formData, 'state'),
        postal_code: nullableText(
          formData,
          'postal_code',
        ),
        latitude: nullableNumber(
          formData,
          'latitude',
        ),
        longitude: nullableNumber(
          formData,
          'longitude',
        ),
        land_area_sqft: nullableNumber(
          formData,
          'land_area_sqft',
        ),
        total_units: nullableInteger(
          formData,
          'total_units',
        ),
        total_towers: nullableInteger(
          formData,
          'total_towers',
        ),
        total_floors: nullableInteger(
          formData,
          'total_floors',
        ),
        status: enumValues.status,
        launch_date: nullableText(
          formData,
          'launch_date',
        ),
        possession_date: nullableText(
          formData,
          'possession_date',
        ),
        rera_number: nullableText(
          formData,
          'rera_number',
        ),
        description: nullableText(
          formData,
          'description',
        ),
        highlights: nullableText(
          formData,
          'highlights',
        ),
        amenities: lines(formData, 'amenities', 40),
        nearby: lines(formData, 'nearby', 20),
        on_website: formData.get('on_website') === 'on',
        price_min: nullableNumber(
          formData,
          'price_min',
        ),
        price_max: nullableNumber(
          formData,
          'price_max',
        ),
      })
      .select('id')
      .single()

    if (error) {
      return {
        ok: false,
        message: error.message,
      }
    }

    const namesFailed = await saveNames(backend, data.id, formData)

    revalidatePath('/dashboard/inventory')
    revalidatePath(
      '/dashboard/inventory/projects',
    )

    return {
      ok: true,
      message: namesFailed ? `The project was added, but not its area and builder: ${namesFailed}` : 'Project created successfully.',
      projectId: data.id,
    }
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error
          ? error.message
          : 'Unable to create project.',
    }
  }
}

export async function updateProject(
  projectId: string,
  _previousState: ProjectActionState,
  formData: FormData,
): Promise<ProjectActionState> {
  try {
    const backend = await createClient()

    if (!projectId) {
      return {
        ok: false,
        message: 'Project ID is required.',
      }
    }

    const name = text(formData, 'name')

    if (!name) {
      return {
        ok: false,
        message: 'Project name is required.',
      }
    }

    const slug = createSlug(
      text(formData, 'slug') || name,
    )

    if (!slug) {
      return {
        ok: false,
        message: 'A valid project slug is required.',
      }
    }

    const enumValues = getProjectEnums(formData)

    if ('error' in enumValues) {
      return {
        ok: false,
        message: enumValues.error,
      }
    }

    const slugValidation = await validateSlug(
      backend,
      slug,
      projectId,
    )

    if (slugValidation.error) {
      return {
        ok: false,
        message: slugValidation.error,
      }
    }

    const { data: changed, error } = await backend
      .from('projects')
      .update({
        name,
        slug,
        property_category:
          enumValues.propertyCategory,
        property_type:
          enumValues.propertyType,
        address_line_1: nullableText(
          formData,
          'address_line_1',
        ),
        address_line_2: nullableText(
          formData,
          'address_line_2',
        ),
        city: nullableText(formData, 'city'),
        state: nullableText(formData, 'state'),
        postal_code: nullableText(
          formData,
          'postal_code',
        ),
        latitude: nullableNumber(
          formData,
          'latitude',
        ),
        longitude: nullableNumber(
          formData,
          'longitude',
        ),
        land_area_sqft: nullableNumber(
          formData,
          'land_area_sqft',
        ),
        total_units: nullableInteger(
          formData,
          'total_units',
        ),
        total_towers: nullableInteger(
          formData,
          'total_towers',
        ),
        total_floors: nullableInteger(
          formData,
          'total_floors',
        ),
        status: enumValues.status,
        launch_date: nullableText(
          formData,
          'launch_date',
        ),
        possession_date: nullableText(
          formData,
          'possession_date',
        ),
        rera_number: nullableText(
          formData,
          'rera_number',
        ),
        description: nullableText(
          formData,
          'description',
        ),
        highlights: nullableText(
          formData,
          'highlights',
        ),
        amenities: lines(formData, 'amenities', 40),
        nearby: lines(formData, 'nearby', 20),
        on_website: formData.get('on_website') === 'on',
        price_min: nullableNumber(
          formData,
          'price_min',
        ),
        price_max: nullableNumber(
          formData,
          'price_max',
        ),
        updated_at: new Date().toISOString(),
      })
      .eq('id', projectId)
      .select('id')

    if (error) {
      return {
        ok: false,
        message: error.message,
      }
    }

    if (!changed?.length) {
      return {
        ok: false,
        message: NOT_CHANGED,
      }
    }

    const namesFailed = await saveNames(backend, projectId, formData)
    if (namesFailed) return { ok: false, message: namesFailed }

    revalidatePath('/dashboard/inventory')
    revalidatePath(
      '/dashboard/inventory/projects',
    )
    revalidatePath(
      `/dashboard/inventory/projects/${projectId}`,
    )

    return {
      ok: true,
      message: 'Project updated successfully.',
      projectId,
    }
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error
          ? error.message
          : 'Unable to update project.',
    }
  }
}

export async function deleteProject(
  projectId: string,
): Promise<ProjectActionState> {
  try {
    const backend = await createClient()

    if (!projectId) {
      return {
        ok: false,
        message: 'Project ID is required.',
      }
    }

    const { count, error: unitError } =
      await backend
        .from('units')
        .select('*', {
          count: 'exact',
          head: true,
        })
        .eq('project_id', projectId)

    if (unitError) {
      return {
        ok: false,
        message: unitError.message,
      }
    }

    if ((count ?? 0) > 0) {
      return {
        ok: false,
        message:
          'This project has units attached to it and cannot be deleted.',
      }
    }

    const {
      count: configurationCount,
      error: configurationError,
    } = await backend
      .from('project_configurations')
      .select('*', {
        count: 'exact',
        head: true,
      })
      .eq('project_id', projectId)

    if (configurationError) {
      return {
        ok: false,
        message: configurationError.message,
      }
    }

    if ((configurationCount ?? 0) > 0) {
      return {
        ok: false,
        message:
          'This project has configurations attached to it and cannot be deleted.',
      }
    }

    const { data: changed, error } = await backend
      .from('projects')
      .delete()
      .eq('id', projectId)
      .select('id')

    if (error) {
      return {
        ok: false,
        message: error.message,
      }
    }

    if (!changed?.length) {
      return {
        ok: false,
        message: NOT_CHANGED,
      }
    }

    revalidatePath('/dashboard/inventory')
    revalidatePath(
      '/dashboard/inventory/projects',
    )

    return {
      ok: true,
      message: 'Project deleted successfully.',
    }
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error
          ? error.message
          : 'Unable to delete project.',
    }
  }
}