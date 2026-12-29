import { ArrowRight, Building2, UsersRound } from 'lucide-react'
import Link from 'next/link'

import { ImportHistory } from '@/components/imports/import-history'
import { createClient } from '@/lib/backend/server'

const kinds = [
  { href: '/dashboard/imports/leads', icon: UsersRound, title: 'Import buyers', text: 'Your list of buyers, with phone numbers, budgets and what they want.' },
  { href: '/dashboard/imports/properties', icon: Building2, title: 'Import homes', text: 'Your list of flats, houses and plots, with prices and sizes.' },
]

export default async function ImportsPage() {
  const backend = await createClient()
  const { data: jobs, error } = await backend.from('crm_import_jobs').select('*').order('created_at', { ascending: false }).limit(20)
  if (error) throw new Error(error.message)

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Import</h1>
        <p className="mt-1 text-sm text-muted-foreground">Bring in the lists you already keep in Excel or Google Sheets.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {kinds.map(({ href, icon: Icon, title, text }) => (
          <Link key={href} href={href} className="group flex items-start gap-4 rounded-xl border bg-card p-5 transition-colors hover:bg-accent/40">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-gold/15 text-brand-gold-dark">
              <Icon className="size-5" aria-hidden="true" />
            </span>
            <span className="flex-1">
              <span className="font-semibold">{title}</span>
              <span className="mt-1 block text-sm text-muted-foreground">{text}</span>
            </span>
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        ))}
      </div>

      <section className="space-y-3">
        <h2 className="font-semibold">Past imports</h2>
        <ImportHistory jobs={jobs ?? []} />
      </section>
    </div>
  )
}
