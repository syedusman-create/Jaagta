import { MessageCircle, Phone } from 'lucide-react'
import Link from 'next/link'

import { buttonVariants } from '@/components/ui/button'
import { JAAGTA, pageOf } from '@/lib/links'
import { readPractice } from '@/lib/site'
import { whatsapp } from '@/lib/types'

export const dynamic = 'force-dynamic'

export default async function PracticeLayout({ params, children }: { params: Promise<{ practice: string }>; children: React.ReactNode }) {
  const practice = await readPractice((await params).practice)
  // The page itself then says so, or leads to the new address
  if (!practice) return children
  const home = pageOf(practice.slug)
  const chat = practice.phone ? whatsapp(practice.phone, `Hello ${practice.name}, `) : null
  const links = [
    practice.topics.length || practice.professionals.some((one) => one.treats.length) ? { href: `${home}#treats`, label: 'What we treat' } : null,
    { href: `${home}#people`, label: practice.professionals.length > 1 ? 'Our team' : 'About' },
    { href: `${home}#fees`, label: 'Fees' },
    { href: `${home}#questions`, label: 'Questions' },
    { href: `${home}#find-us`, label: practice.clinic_address ? 'Find us' : 'Areas' },
  ].filter((one) => one !== null)

  return (
    <div className="min-h-dvh pb-[4.75rem] md:pb-0">
      <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-4 sm:px-8">
          <Link href={home} className="min-w-0 truncate text-lg font-bold tracking-tight">{practice.name}</Link>
          <nav aria-label="Main" className="hidden items-center gap-6 text-sm font-medium md:flex">
            {links.map((one) => <Link key={one.href} href={one.href} className="whitespace-nowrap text-muted-foreground hover:text-foreground">{one.label}</Link>)}
            <Link href={`${home}/book`} className={buttonVariants({ className: 'h-10 px-5' })}>Book a visit</Link>
          </nav>
          {practice.phone ? <a href={`tel:${practice.phone}`} className="shrink-0 text-sm font-semibold md:hidden">{practice.phone}</a> : null}
        </div>
      </header>

      {children}

      <footer className="bg-brand-navy-deep text-white/75">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 text-sm leading-7 sm:grid-cols-[1.4fr_1fr_1fr] sm:px-8">
          <div>
            <p className="text-lg font-bold text-white">{practice.name}</p>
            {practice.clinic_address ? <p className="mt-2 max-w-xs whitespace-pre-line">{practice.clinic_address}</p> : null}
            {practice.phone ? <p className="mt-2"><a href={`tel:${practice.phone}`} className="font-semibold text-white hover:underline">{practice.phone}</a></p> : null}
          </div>
          <ul className="space-y-1">{links.map((one) => <li key={one.href}><Link href={one.href} className="hover:text-white hover:underline">{one.label}</Link></li>)}<li><Link href={`${home}/book`} className="hover:text-white hover:underline">Book a visit</Link></li></ul>
          <div>
            <p>This website does not replace a visit. In an emergency, call <a href="tel:112" className="font-semibold text-white">112</a>.</p>
            <p className="mt-4">Booking by <a href={JAAGTA} className="font-semibold text-white hover:underline">Jaagta</a></p>
          </div>
        </div>
      </footer>

      <nav data-book-bar aria-label="Contact" className="fixed inset-x-0 bottom-0 z-30 flex gap-2 border-t bg-card p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden">
        {practice.phone ? <a href={`tel:${practice.phone}`} aria-label="Call" className={buttonVariants({ variant: 'outline', className: 'size-12 shrink-0 p-0' })}><Phone className="size-5" /></a> : null}
        {chat ? <a href={chat} target="_blank" rel="noreferrer" aria-label="WhatsApp" className={buttonVariants({ variant: 'outline', className: 'size-12 shrink-0 p-0' })}><MessageCircle className="size-5" /></a> : null}
        <Link href={`${home}/book`} className={buttonVariants({ className: 'h-12 flex-1 text-base' })}>Book a visit</Link>
      </nav>
    </div>
  )
}
