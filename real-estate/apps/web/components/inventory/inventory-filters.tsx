'use client'

import { useEffect, useMemo, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { MoreFilters } from '@/components/ui/more-filters'
import { sentence } from '@/lib/utils'
import {
  LISTING_TYPES,
  PROPERTY_TYPES,
  UNIT_STATUSES,
} from '@/lib/crm/inventory/types'

type Option = {
  id: string
  name: string
}

type PhaseOption = Option & {
  project_id: string
}

type TowerOption = Option & {
  project_id: string
  phase_id: string | null
}

type ConfigurationOption = Option & {
  project_id: string
}

type Props = {
  projects: Option[]
  developers: Option[]
  phases: PhaseOption[]
  towers: TowerOption[]
  configurations: ConfigurationOption[]
}

export function InventoryFilters({
  projects,
  developers,
  phases,
  towers,
  configurations,
}: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const initial = useMemo(
    () => ({
      q: searchParams.get('q') ?? '',
      project:
        searchParams.get('project') ?? '',
      developer:
        searchParams.get('developer') ?? '',
      phase:
        searchParams.get('phase') ?? '',
      tower:
        searchParams.get('tower') ?? '',
      configuration:
        searchParams.get('configuration') ?? '',
      status:
        searchParams.get('status') ?? '',
      propertyType:
        searchParams.get('propertyType') ?? '',
      listingType:
        searchParams.get('listingType') ?? '',
      bedrooms:
        searchParams.get('bedrooms') ?? '',
    }),
    [searchParams],
  )

  const [query, setQuery] = useState(
    initial.q,
  )

  useEffect(() => {
    setQuery(initial.q)
  }, [initial.q])

  useEffect(() => {    if (query.trim() === initial.q) return
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams(
        searchParams.toString(),
      )

      if (query.trim()) {
        params.set('q', query.trim())
      } else {
        params.delete('q')
      }

      router.replace(
        `${pathname}?${params.toString()}`,
      )
    }, 300)

    return () => window.clearTimeout(timer)
  }, [    query,
    initial.q,
    pathname,
    router,
    searchParams,
  ])

  const selectedProject = initial.project
  const selectedPhase = initial.phase

  const visiblePhases = selectedProject
    ? phases.filter(
        (phase) =>
          phase.project_id ===
          selectedProject,
      )
    : phases

  const visibleTowers = towers.filter(
    (tower) => {
      if (
        selectedProject &&
        tower.project_id !== selectedProject
      ) {
        return false
      }

      if (
        selectedPhase &&
        tower.phase_id !== selectedPhase
      ) {
        return false
      }

      return true
    },
  )

  const visibleConfigurations =
    configurations.filter(
      (configuration) =>
        !selectedProject ||
        configuration.project_id ===
          selectedProject,
    )

  function updateFilter(
    key: string,
    value: string,
  ) {
    const params = new URLSearchParams(
      searchParams.toString(),
    )

    if (value) {
      params.set(key, value)
    } else {
      params.delete(key)
    }

    if (key === 'project') {
      params.delete('phase')
      params.delete('tower')
      params.delete('configuration')
    }

    if (key === 'phase') {
      params.delete('tower')
    }

    router.push(
      `${pathname}?${params.toString()}`,
    )
  }

  function clearFilters() {
    const params = new URLSearchParams()

    if (query.trim()) {
      params.set('q', query.trim())
    }

    router.push(
      `${pathname}?${params.toString()}`,
    )
  }

  const choices: [key: keyof typeof initial, label: string, options: { value: string; label: string }[]][] = [
    ['project', 'All projects', named(projects)],
    ['bedrooms', 'Any size', ['1', '2', '3', '4', '5'].map((n) => ({ value: n, label: `${n} BHK` }))],
    ['status', 'Any status', UNIT_STATUSES.map((value) => ({ value, label: sentence(value) }))],
    ['listingType', 'Sale or rent', LISTING_TYPES.map((value) => ({ value, label: sentence(value) }))],
    ['propertyType', 'Any kind', PROPERTY_TYPES.map((value) => ({ value, label: sentence(value) }))],
    ['developer', 'All developers', named(developers)],
    ['phase', 'All phases', named(visiblePhases)],
    ['tower', 'All towers', named(visibleTowers)],
    ['configuration', 'All home types', named(visibleConfigurations)],
  ]
  const active = choices.filter(([key]) => initial[key]).length

  return (
    <div className="grid gap-3 rounded-xl border bg-card p-4">
      <input
        type="search"
        aria-label="Search homes"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Home number, project or tower"
        className="h-10 w-full rounded-md border bg-background px-3 text-sm"
      />

      <MoreFilters active={active} className="grid-cols-2 lg:grid-cols-5">
        {choices.map(([key, label, options]) =>
          // Nothing to choose between: leave it out
          options.length ? (
            <select
              key={key}
              aria-label={label}
              value={initial[key]}
              onChange={(event) => updateFilter(key, event.target.value)}
              className="h-10 w-full min-w-0 rounded-md border bg-background px-3 text-sm"
            >
              <option value="">{label}</option>
              {options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          ) : null,
        )}
      </MoreFilters>

      {active ? (
        <button type="button" onClick={clearFilters} className="justify-self-start text-sm font-medium underline underline-offset-4">
          Clear filters
        </button>
      ) : null}
    </div>
  )
}

const named = (options: Option[]) => options.map((option) => ({ value: option.id, label: option.name }))
