import Link from 'next/link'

import { JaagtaLogo } from '@/components/brand/logo'
import { buttonVariants } from '@/components/ui/button'

const STEPS = [
  ['The patient books a first visit', 'On your own page, from the times that are really free. At your clinic, or at their home.'],
  ['You see them and send a plan', 'Eight visits, Mondays and Thursdays at 4 pm: they see every date and the total cost.'],
  ['They accept it once', 'All the visits are in your diary. They can move one without losing the rest.'],
] as const

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-5 sm:px-8">
        <span className="flex items-center gap-3"><JaagtaLogo className="h-8 w-auto text-brand-navy" /><span className="border-l pl-3 text-sm font-medium text-brand-gold-dark">Clinics</span></span>
        <Link href="/login" className={buttonVariants({ variant: 'outline', className: 'h-10 px-4' })}>Sign in</Link>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-12 pb-20 sm:px-8 sm:pt-20">
        <h1 className="max-w-3xl text-4xl leading-[1.08] text-balance sm:text-6xl">Book the whole treatment, not one visit at a time.</h1>
        <p className="mt-6 max-w-xl text-lg leading-8 text-muted-foreground">For physiotherapists, dentists and others whose patients come back. A page to be booked on, a diary, and treatment plans.</p>
        <ol className="mt-16 grid gap-px overflow-hidden rounded-2xl border bg-border md:grid-cols-3">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="bg-card p-6 sm:p-8"><span className="text-sm font-semibold text-brand-gold-dark tabular-nums">{i + 1}</span><h2 className="mt-3 text-xl leading-7">{title}</h2><p className="mt-2 leading-7 text-muted-foreground">{text}</p></li>
          ))}
        </ol>
        <p className="mt-8 leading-7 text-muted-foreground">New clinics join by invitation from Jaagta.</p>
      </main>
    </div>
  )
}
