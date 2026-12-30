import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="max-w-md space-y-3">
        <h1 className="text-2xl">There is no page here</h1>
        <p className="leading-7 text-muted-foreground">The address may be wrong, or the clinic has taken its page offline. If they sent you a link, ask them for a new one.</p>
        <Link href="/" className="font-semibold text-brand-gold-dark underline">Jaagta Clinics</Link>
      </div>
    </main>
  )
}
