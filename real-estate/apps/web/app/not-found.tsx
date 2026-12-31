import { JaagtaLogo } from '@/components/brand/logo'
import { JAAGTA } from '@/lib/links'
import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="max-w-md space-y-4">
        <a href={JAAGTA} className="mb-10 inline-block"><JaagtaLogo className="h-8 w-auto text-brand-navy" /></a>
        <h1 className="text-2xl">There is no page here</h1>
        <p className="leading-7 text-muted-foreground">The address may be wrong, the home may be sold or rented, or the agent has taken the website offline. If they sent you a link, ask them for a new one.</p>
        <p className="flex flex-wrap gap-x-6 gap-y-2 font-semibold text-brand-gold-dark"><Link href="/login" className="underline">Sign in</Link><a href={JAAGTA} className="underline">Jaagta website</a></p>
      </div>
    </main>
  )
}
