import Link from 'next/link'
import { JaagtaLogo } from '@/components/brand/logo'
import { ArrowRight } from 'lucide-react'

export function LandingHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-brand-navy/10 bg-brand-cream/95 backdrop-blur">
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between px-5 sm:px-8">
        <Link
          href="/"
          className="flex items-center gap-3 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-brand-gold"
          aria-label="Jaagta Real Estate home"
        >
          <JaagtaLogo className="h-9 w-auto text-brand-navy" />
          <span className="hidden border-l border-brand-navy/15 pl-3 text-sm font-medium text-brand-gold-dark sm:block">
            Real estate
          </span>
        </Link>

        <nav
          className="hidden items-center gap-8 md:flex"
          aria-label="Primary navigation"
        >
          <a
            href="#platform"
            className="text-sm font-medium text-brand-navy/70 transition-colors hover:text-brand-navy"
          >
            Platform
          </a>

          <a
            href="#capabilities"
            className="text-sm font-medium text-brand-navy/70 transition-colors hover:text-brand-navy"
          >
            Capabilities
          </a>

          <a
            href="#about"
            className="text-sm font-medium text-brand-navy/70 transition-colors hover:text-brand-navy"
          >
            About
          </a>
        </nav>

        <Link
          href="/login"
          className="group inline-flex h-10 items-center gap-2 rounded-md bg-action text-action-foreground px-4 text-sm font-semibold text-brand-ivory shadow-sm transition-all hover:bg-action-hover hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold focus-visible:ring-offset-2"
        >
          Sign in
          <ArrowRight
            className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </Link>
      </div>
    </header>
  )
}