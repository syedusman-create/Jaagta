import Link from 'next/link'

/** For someone who cannot join yet. */
export function InviteNote({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h1 className="text-3xl font-semibold tracking-[-0.035em] text-brand-navy">{title}</h1>
      <p className="mt-3 text-sm leading-6 text-brand-navy/60">{children}</p>
      <Link href="/login" className="mt-6 inline-block text-sm font-semibold text-brand-gold-dark hover:text-brand-navy">
        Go to sign in
      </Link>
    </div>
  )
}
