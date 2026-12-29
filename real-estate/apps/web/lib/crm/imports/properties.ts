import type { BackendClient } from '@/lib/backend/server'

import type {
  ImportExecutionResult,
  ImportRow,
} from './types'

function value(row: ImportRow, field: string): string {
  return row.values[field] ?? ''
}

function nullableNumber(
  valueToParse: string,
): number | null {
  if (!valueToParse) {
    return null
  }

  const parsed = Number(valueToParse)

  return Number.isFinite(parsed)
    ? parsed
    : null
}

function slugify(valueToSlugify: string): string {
  return valueToSlugify
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export async function executePropertyImport(
  backend: BackendClient,
  rows: ImportRow[],
): Promise<ImportExecutionResult> {
  let importedRows = 0
  let skippedRows = 0
  let failedRows = 0

  let projectsCreated = 0
  let configurationsCreated = 0
  let unitsCreated = 0

  const issues: ImportExecutionResult['issues'] = []

  for (const row of rows) {
    try {
      const projectName = value(
        row,
        'project_name',
      )

      if (!projectName) {
        throw new Error('Project name is required.')
      }

      const projectSlug =
        value(row, 'project_slug') ||
        slugify(projectName)

      if (!projectSlug) {
        throw new Error(
          'Unable to generate a project slug.',
        )
      }

      /*
       * Find the builder, or add one.
       */
      let developerId: string | null = null

      const developerName = value(
        row,
        'developer_name',
      )

      if (developerName) {
        const {
          data: developer,
          error: developerError,
        } = await backend
          .from('developers')
          .select('id')
          .eq('name', developerName)
          .limit(1)
          .maybeSingle()

        if (developerError) {
          throw new Error(
            `Unable to resolve developer: ${developerError.message}`,
          )
        }

        developerId = developer?.id ?? null

        if (!developerId) {
          const { data: added, error: addError } = await backend
            .from('developers')
            .insert({ name: developerName, slug: slugify(developerName) })
            .select('id')
            .single()
          if (addError) throw new Error(`Unable to add the builder: ${addError.message}`)
          developerId = added.id
        }
      }

      /*
       * Resolve or create project.
       */
      let projectId: string | null = null

      const {
        data: existingProject,
        error: projectLookupError,
      } = await backend
        .from('projects')
        .select('id')
        .eq('slug', projectSlug)
        .limit(1)
        .maybeSingle()

      if (projectLookupError) {
        throw new Error(
          `Unable to find project: ${projectLookupError.message}`,
        )
      }

      projectId = existingProject?.id ?? null

      if (!projectId) {
        const {
          data: createdProject,
          error: projectError,
        } = await backend
          .from('projects')
          .insert({
            developer_id: developerId,
            name: projectName,
            slug: projectSlug,
            property_category:
              value(
                row,
                'property_category',
              ) || 'primary_sale',
            property_type:
              value(
                row,
                'property_type',
              ) || 'apartment',
            city:
              value(row, 'city') || null,
            state:
              value(row, 'state') || null,
            postal_code:
              value(row, 'postal_code') || null,
            address_line_1:
              value(
                row,
                'address_line_1',
              ) || null,
            address_line_2:
              value(
                row,
                'address_line_2',
              ) || null,
            status:
              value(
                row,
                'project_status',
              ) || 'upcoming',
            launch_date:
              value(
                row,
                'launch_date',
              ) || null,
            possession_date:
              value(
                row,
                'possession_date',
              ) || null,
            rera_number:
              value(
                row,
                'rera_number',
              ) || null,
            description:
              value(
                row,
                'description',
              ) || null,
            highlights:
              value(
                row,
                'highlights',
              ) || null,
            price_min: nullableNumber(
              value(row, 'price_min'),
            ),
            price_max: nullableNumber(
              value(row, 'price_max'),
            ),
          })
          .select('id')
          .single()

        if (projectError) {
          throw new Error(
            `Unable to create project: ${projectError.message}`,
          )
        }

        projectId = createdProject.id
        projectsCreated += 1
      }

      if (!projectId) {
        throw new Error(
          'Unable to resolve the imported project.',
        )
      }

      /*
       * Resolve or create configuration.
       *
       * Configuration is optional. A row can therefore create
       * only a project when configuration_name is absent.
       */
      const configurationName = value(
        row,
        'configuration_name',
      )

      let configurationId: string | null = null

      if (configurationName) {
        const {
          data: existingConfiguration,
          error: configurationLookupError,
        } = await backend
          .from('project_configurations')
          .select('id')
          .eq('project_id', projectId)
          .eq(
            'configuration_name',
            configurationName,
          )
          .limit(1)
          .maybeSingle()

        if (configurationLookupError) {
          throw new Error(
            `Unable to find configuration: ${configurationLookupError.message}`,
          )
        }

        configurationId =
          existingConfiguration?.id ?? null

        if (!configurationId) {
          const {
            data: createdConfiguration,
            error: configurationError,
          } = await backend
            .from('project_configurations')
            .insert({
              project_id: projectId,
              configuration_name:
                configurationName,
              bedrooms:
                nullableNumber(
                  value(
                    row,
                    'bedrooms',
                  ),
                ) ?? 0,
              bathrooms:
                nullableNumber(
                  value(
                    row,
                    'bathrooms',
                  ),
                ),
              carpet_area_min:
                nullableNumber(
                  value(
                    row,
                    'carpet_area_min',
                  ),
                ),
              carpet_area_max:
                nullableNumber(
                  value(
                    row,
                    'carpet_area_max',
                  ),
                ),
              builtup_area_min:
                nullableNumber(
                  value(
                    row,
                    'builtup_area_min',
                  ),
                ),
              builtup_area_max:
                nullableNumber(
                  value(
                    row,
                    'builtup_area_max',
                  ),
                ),
              super_builtup_area_min:
                nullableNumber(
                  value(
                    row,
                    'super_builtup_area_min',
                  ),
                ),
              super_builtup_area_max:
                nullableNumber(
                  value(
                    row,
                    'super_builtup_area_max',
                  ),
                ),
              price_min:
                nullableNumber(
                  value(
                    row,
                    'price_min',
                  ),
                ),
              price_max:
                nullableNumber(
                  value(
                    row,
                    'price_max',
                  ),
                ),
              price_per_sqft_min: null,
              price_per_sqft_max: null,
              total_available_units: 0,
            })
            .select('id')
            .single()

          if (configurationError) {
            throw new Error(
              `Unable to create configuration: ${configurationError.message}`,
            )
          }

          configurationId =
            createdConfiguration.id

          configurationsCreated += 1
        }
      }

      /*
       * Resolve or create unit.
       *
       * A property CSV row without unit_number is still useful for
       * project/configuration imports, but it does not create a unit.
       */
      const unitNumber = value(
        row,
        'unit_number',
      )

      if (unitNumber) {
        const {
          data: existingUnit,
          error: unitLookupError,
        } = await backend
          .from('units')
          .select('id')
          .eq('project_id', projectId)
          .eq('unit_number', unitNumber)
          .limit(1)
          .maybeSingle()

        if (unitLookupError) {
          throw new Error(
            `Unable to find unit: ${unitLookupError.message}`,
          )
        }

        if (existingUnit) {
          skippedRows += 1

          issues.push({
            rowNumber: row.rowNumber,
            severity: 'warning',
            field: 'unit_number',
            message:
              `Unit "${unitNumber}" already exists in this project and was skipped.`,
          })

          continue
        }

        const { error: unitError } =
          await backend
            .from('units')
            .insert({
              project_id: projectId,
              configuration_id:
                configurationId,
              unit_number: unitNumber,
              floor_number:
                nullableNumber(
                  value(
                    row,
                    'floor_number',
                  ),
                ),
              carpet_area_sqft:
                nullableNumber(
                  value(
                    row,
                    'carpet_area_sqft',
                  ),
                ),
              builtup_area_sqft:
                nullableNumber(
                  value(
                    row,
                    'builtup_area_sqft',
                  ),
                ),
              super_builtup_area_sqft:
                nullableNumber(
                  value(
                    row,
                    'super_builtup_area_sqft',
                  ),
                ),
              balcony_area_sqft:
                nullableNumber(
                  value(
                    row,
                    'balcony_area_sqft',
                  ),
                ),
              bedrooms:
                nullableNumber(
                  value(
                    row,
                    'bedrooms',
                  ),
                ),
              bathrooms:
                nullableNumber(
                  value(
                    row,
                    'bathrooms',
                  ),
                ),
              facing:
                value(
                  row,
                  'facing',
                ) || null,
              parking_count:
                nullableNumber(
                  value(
                    row,
                    'parking_count',
                  ),
                ),
              asking_price:
                nullableNumber(
                  value(
                    row,
                    'asking_price',
                  ),
                ),
              price_per_sqft:
                nullableNumber(
                  value(
                    row,
                    'price_per_sqft',
                  ),
                ),
              status:
                value(
                  row,
                  'unit_status',
                ) || 'available',
            })

        if (unitError) {
          throw new Error(
            `Unable to create unit: ${unitError.message}`,
          )
        }

        unitsCreated += 1
      }

      importedRows += 1
    } catch (error) {
      failedRows += 1

      issues.push({
        rowNumber: row.rowNumber,
        severity: 'error',
        message:
          error instanceof Error
            ? error.message
            : 'Unable to import property row.',
      })
    }
  }

  return {
    importedRows,
    skippedRows,
    failedRows,
    issues,
    projectsCreated,
    configurationsCreated,
    unitsCreated,
  }
}