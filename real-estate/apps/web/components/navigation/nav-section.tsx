import type { ReactNode } from 'react'

export default function NavSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="px-2 py-2.5">
      <div className="mb-1.5 px-5 text-xs font-semibold text-sidebar-foreground/60">{title}</div>
      <div className="space-y-0.5">{children}</div>
    </section>
  )
}
