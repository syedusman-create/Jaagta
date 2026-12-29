'use client'

import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef } from 'react'

/** The page above an inner page. Main pages, the ones in the menu, have none. */
function parentOf(path: string): { href: string; label: string } | null {
  const project = path.match(/^(\/dashboard\/inventory\/projects\/[^/]+)\/.+/)
  if (project?.[1]) return { href: project[1], label: 'Project' }
  if (path.startsWith('/dashboard/inventory/projects/')) return { href: '/dashboard/inventory/projects', label: 'Projects' }
  if (path.startsWith('/dashboard/inventory/')) return { href: '/dashboard/inventory', label: 'Inventory' }
  if (path.startsWith('/dashboard/leads/')) return { href: '/dashboard/leads', label: 'Leads' }
  if (path.startsWith('/dashboard/imports/')) return { href: '/dashboard/imports', label: 'Import' }
  return null
}

export default function BackButton() {
  const router = useRouter()
  const path = usePathname()
  const visited = useRef<[previous: string, current: string]>(['', path])

  useEffect(() => {
    if (visited.current[1] !== path) visited.current = [visited.current[1], path]
  }, [path])

  const parent = parentOf(path)
  if (!parent) return null

  return (
    <Link
      href={parent.href}
      onClick={(event) => {
        // Straight from the list: go back to it with its search and page number
        if (visited.current[0] === parent.href && !event.metaKey && !event.ctrlKey) {
          event.preventDefault()
          router.back()
        }
      }}
      className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-input bg-background px-3 text-sm font-medium shadow-xs transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      {parent.label}
    </Link>
  )
}
