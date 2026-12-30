'use client'

import { Building, CalendarDays, CalendarRange, IndianRupee, Settings, UsersRound } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { cn } from '@/lib/utils'

const MAIN = [
  { href: '/dashboard', label: 'Today', icon: CalendarDays },
  { href: '/dashboard/week', label: 'Week', icon: CalendarRange },
  { href: '/dashboard/patients', label: 'Patients', icon: UsersRound },
  { href: '/dashboard/money', label: 'Money', icon: IndianRupee },
  { href: '/dashboard/settings', label: 'Settings', icon: Settings },
]
const PLATFORM = { href: '/dashboard/practices', label: 'Clinics', icon: Building }

/** A bar at the bottom on a phone, where a thumb reaches; a side menu on a computer. */
export function Nav({ platform }: { platform: boolean }) {
  const path = usePathname()
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 flex border-t border-sidebar-border bg-sidebar pb-[env(safe-area-inset-bottom)] text-sidebar-foreground md:static md:flex-col md:gap-1 md:border-0 md:p-3">
      {[...MAIN, ...(platform ? [PLATFORM] : [])].map(({ href, label, icon: Icon }) => {
        const active = path === href || (href !== '/dashboard' && path.startsWith(`${href}/`))
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex min-w-0 flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-semibold transition-colors md:flex-none md:flex-row md:gap-3 md:rounded-lg md:px-3 md:text-sm',
              active ? 'text-brand-gold-light md:bg-sidebar-accent' : 'text-sidebar-foreground/65 hover:text-sidebar-foreground',
            )}
          >
            <Icon className="size-5 shrink-0 md:size-4.5" strokeWidth={1.8} aria-hidden="true" />
            {label}
          </Link>
        )
      })}
    </nav>
  )
}
