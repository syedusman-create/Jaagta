import { Input } from '@/components/ui/input'

const inputClass =
  'h-11 border-brand-navy/15 bg-white text-brand-navy placeholder:text-brand-navy/35 focus-visible:border-brand-gold focus-visible:ring-brand-gold/20'

export function Field({ label, hint, ...input }: { label: string; hint?: string } & React.ComponentProps<'input'>) {
  return (
    <div className="space-y-2">
      <label htmlFor={input.name} className="text-sm font-semibold text-brand-navy">
        {label}
      </label>
      <Input id={input.name} required className={inputClass} {...input} />
      {hint && <p className="text-xs text-brand-navy/50">{hint}</p>}
    </div>
  )
}

export function FormError({ children }: { children: string | null }) {
  if (!children) return null
  return (
    <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm leading-6 text-red-700">
      {children}
    </div>
  )
}

export function SubmitButton({ pending, children }: { pending: boolean; children: string }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex h-11 w-full items-center justify-center rounded-md bg-action px-5 text-sm font-semibold text-brand-ivory shadow-sm transition-all hover:bg-action-hover hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? 'One moment…' : children}
    </button>
  )
}
