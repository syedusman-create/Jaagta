/** A few numbers side by side in one card: two columns on a phone, one row on a computer. */
export function Stats({ label, items }: { label: string; items: { label: string; value: string | number; alert?: boolean }[] }) {
  if (!items.length) return null
  return (
    <dl aria-label={label} className="grid grid-cols-2 gap-x-6 gap-y-4 rounded-xl border bg-card p-4 sm:flex sm:flex-wrap sm:gap-x-10 sm:px-5">
      {items.map((item) => (
        <div key={item.label} className="flex flex-col-reverse">
          <dt className="text-sm text-muted-foreground">{item.label}</dt>
          <dd className={`text-xl font-semibold tabular-nums ${item.alert ? 'text-destructive' : ''}`}>{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}
