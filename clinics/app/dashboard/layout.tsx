import type { Metadata } from 'next'
import Link from 'next/link'

import { Nav } from '@/components/app/nav'
import { JaagtaLogo } from '@/components/brand/logo'
import { session } from '@/lib/session'
import { ROLE } from '@/lib/types'

// Added to a home screen, it opens the dashboard. Patients' pages don't offer that.
export const metadata: Metadata = { manifest: '/app.webmanifest', appleWebApp: { capable: true, title: 'Jaagta' }, icons: { icon: '/icon.svg', apple: '/icon-192.png' } }

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { backend, me, practice } = await session()
  const { data: platform } = await backend.rpc('is_platform_admin')

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[224px_minmax(0,1fr)]">
      <aside className="bg-sidebar text-sidebar-foreground md:sticky md:top-0 md:flex md:h-dvh md:flex-col">
        <Link href="/dashboard" className="hidden items-center gap-3 px-5 pt-6 pb-4 md:flex">
          <JaagtaLogo className="h-7 w-auto" />
          <span className="border-l border-sidebar-border pl-3 text-xs font-medium text-sidebar-foreground/70">Clinics</span>
        </Link>
        <Nav platform={Boolean(platform)} />
        <Link href="/dashboard/settings/account" className="mt-auto hidden border-t border-sidebar-border px-5 py-4 hover:bg-sidebar-accent md:block">
          <span className="block truncate text-sm font-semibold">{me.full_name}</span>
          <span className="block text-xs text-sidebar-foreground/60">{ROLE[me.role]}</span>
        </Link>
      </aside>
      <div className="min-w-0">
        <header className="flex h-14 items-center justify-between gap-4 border-b bg-card px-4 md:hidden">
          <span className="truncate text-sm font-semibold">{practice.name}</span>
          <JaagtaLogo className="h-6 w-auto shrink-0 text-brand-navy" />
        </header>
        <main className="mx-auto w-full max-w-6xl px-4 pt-6 pb-28 md:px-8 md:pt-8 md:pb-12">{children}</main>
      </div>
    </div>
  )
}
