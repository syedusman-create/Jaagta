import type { ReactNode } from 'react'

import { JaagtaLogo } from '@/components/brand/logo'

export default function Sidebar({ children }: { children: ReactNode }) {
  return (
    <aside className="flex h-dvh w-60 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground">
      <div className="flex h-16 shrink-0 items-center gap-3 border-b border-sidebar-border px-5">
        <JaagtaLogo className="h-7 w-auto" />
        <span className="border-l border-sidebar-border pl-3 text-sm font-medium">Real estate</span>
      </div>
      {children}
    </aside>
  )
}
