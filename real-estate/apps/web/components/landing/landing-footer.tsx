import Link from 'next/link'
import { JaagtaLogo } from '@/components/brand/logo'

export function LandingFooter() {
  return (
    <footer className="bg-brand-navy-deep text-brand-ivory">
      <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
        <div className="flex flex-col gap-8 border-b border-white/10 pb-10 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <JaagtaLogo className="h-9 w-auto text-brand-ivory" />
            <span className="border-l border-white/25 pl-3 text-sm font-medium">
              Real estate
            </span>
          </div>

          <Link
            href="/login"
            className="inline-flex h-10 items-center justify-center rounded-md border border-brand-gold/35 px-5 text-sm font-semibold text-brand-ivory transition-colors hover:bg-brand-gold/10"
          >
            Sign in to workspace
          </Link>
        </div>

        <div className="flex flex-col gap-3 pt-7 text-xs text-brand-ivory/60 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Jaagta</p>

          <p>Real estate sales, connected.</p>
        </div>
      </div>
    </footer>
  )
}