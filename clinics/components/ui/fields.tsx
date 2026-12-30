import { cn } from '@/lib/utils'

/** A label, its field, and what to know about it. */
export function Labelled({ label, hint, className, children }: { label: string; hint?: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={cn('block space-y-1.5', className)}>
      <span className="block text-sm font-semibold">{label}</span>
      {children}
      {hint ? <span className="block text-xs leading-5 text-muted-foreground">{hint}</span> : null}
    </label>
  )
}

export function Choice({ name, value, checked, defaultChecked, onChange, disabled, children }: {
  name: string; value: string; checked?: boolean; defaultChecked?: boolean; onChange?: () => void; disabled?: boolean; children: React.ReactNode
}) {
  return (
    <label className="relative flex min-h-11 cursor-pointer items-center justify-center rounded-lg border bg-card px-3 py-2 text-center text-sm font-medium transition-colors hover:border-brand-gold has-checked:border-brand-navy has-checked:bg-brand-navy has-checked:text-white has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-offset-2 has-disabled:cursor-not-allowed has-disabled:opacity-50">
      <input type="radio" className="sr-only" name={name} value={value} checked={checked} defaultChecked={defaultChecked} onChange={onChange} disabled={disabled} />
      {children}
    </label>
  )
}

export function Section({ title, about, aside, children, className }: { title: string; about?: string; aside?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn('rounded-xl border bg-card', className)}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3.5 sm:px-5">
        <div>
          <h2 className="text-base">{title}</h2>
          {about ? <p className="mt-0.5 text-sm text-muted-foreground">{about}</p> : null}
        </div>
        {aside}
      </div>
      {children}
    </section>
  )
}

export function PageTitle({ title, children, aside }: { title: string; children?: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h1 className="text-2xl break-words sm:text-[1.75rem]">{title}</h1>
        {children ? <div className="mt-1 text-sm text-muted-foreground">{children}</div> : null}
      </div>
      {aside}
    </div>
  )
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="px-4 py-6 text-sm leading-6 text-muted-foreground sm:px-5">{children}</p>
}
