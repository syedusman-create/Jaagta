'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { cn } from '@/lib/utils'

const TABS = [
  { href: '/dashboard/settings', label: 'Your page', owner: true },
  { href: '/dashboard/settings/website', label: 'Website', owner: true },
  { href: '/dashboard/settings/services', label: 'Services', owner: true },
  { href: '/dashboard/settings/hours', label: 'Hours' },
  { href: '/dashboard/settings/team', label: 'Team', owner: true },
  { href: '/dashboard/settings/account', label: 'Account' },
]

export function SettingsTabs({ owner }: { owner: boolean }) {
  const path = usePathname()
  return (
    <div className="-mx-4 flex gap-1 overflow-x-auto border-b px-4 md:mx-0 md:px-0">
      {TABS.filter((tab) => owner || !tab.owner).map((tab) => (
        <Link key={tab.href} href={tab.href} aria-current={path === tab.href ? 'page' : undefined}
          className={cn('-mb-px border-b-2 px-3 py-2.5 text-sm font-semibold whitespace-nowrap', path === tab.href ? 'border-brand-gold text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}>
          {tab.label}
        </Link>
      ))}
    </div>
  )
}
