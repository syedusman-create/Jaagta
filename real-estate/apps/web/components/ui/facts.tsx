import type { ReactNode } from 'react'

/** Details with a label each. Anything not filled in is left out, and counted at the end. */
export function Facts({ items, className = 'grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-3' }: { items: [label: string, value: ReactNode][]; className?: string }) {
  const empty = (value: ReactNode) => value === null || value === undefined || value === '' || value === '—'
  const filled = items.filter(([, value]) => !empty(value))
  const missing = items.filter(([, value]) => empty(value)).map(([label]) => label.toLowerCase())
  return (
    <>
      <dl className={className}>
        {filled.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 font-medium break-words">{value}</dd>
          </div>
        ))}
      </dl>
      {missing.length ? <p className="mt-5 text-sm text-muted-foreground">Not filled in: {missing.join(', ')}.</p> : null}
    </>
  )
}
