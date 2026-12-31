import type { Metadata } from 'next'
import { headers } from 'next/headers'
import Link from 'next/link'
import { MessageCircle, Phone } from 'lucide-react'
import type { ReactNode } from 'react'

import { SiteMenu } from '@/components/site/menu'
import { SavedLink } from '@/components/site/saved'
import { JAAGTA, pageOf } from '@/lib/links'
import { photoUrl } from '@/lib/photos/url'
import { readSite } from '@/lib/site/read'
import { whatsappNumber } from '@/lib/site/types'

export const dynamic = 'force-dynamic'

type Props = { children: ReactNode; params: Promise<{ agency: string }> }

export async function generateMetadata(): Promise<Metadata> {
  // The picture beside a shared link needs a full address
  const from = await headers()
  const host = from.get('x-forwarded-host') ?? from.get('host')
  return host ? { metadataBase: new URL(`${/^(localhost|127\.)/.test(host) ? 'http' : 'https'}://${host}`) } : {}
}

export default async function AgencyLayout({ children, params }: Props) {
  const site = await readSite((await params).agency)
  // The page itself then says so, or leads to the new address
  if (!site) return children
  const base = pageOf(site.slug)
  const call = site.phone ? `tel:${site.phone.replace(/[^\d+]/g, '')}` : null
  const chat = site.whatsapp ? `https://wa.me/${whatsappNumber(site.whatsapp)}` : null
  const links = [
    ['Home', base],
    ...(site.projects.length ? [['Projects', `${base}/projects`]] : []),
    ...(site.homes.length || !site.projects.length ? [['Homes', `${base}/homes`]] : []),
    ...(site.area_guides.length ? [['Areas', `${base}#areas`]] : []),
    ['Buying guide', `${base}/buying-guide`],
    ...(site.takes_owners ? [['Sell or let', `${base}/sell`]] : []),
    ...(site.about ? [['About', `${base}#about`]] : []),
    ['Contact', `${base}#enquiry`],
  ] as [string, string][]

  return (
    <div data-theme={site.theme} className="min-h-screen bg-brand-cream pb-20 text-brand-navy md:pb-0">
      <header className="sticky top-0 z-30 border-b border-brand-navy/10 bg-brand-cream/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-5 px-5 sm:px-8">
          <Link href={base} className="flex min-w-0 items-center gap-2.5 text-lg font-bold tracking-tight">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {site.logo ? <img src={photoUrl(site.logo, 'small')} alt="" className="size-10 shrink-0 rounded-md object-cover" /> : null}
            <span className="truncate">{site.name}</span>
          </Link>
          <nav aria-label="Website" className="flex shrink-0 items-center gap-5 text-sm font-semibold xl:gap-6">
            {links.map(([label, href]) => <Link key={href} href={href} className="hidden whitespace-nowrap hover:underline lg:block">{label}</Link>)}
            <SavedLink base={base} />
            {call ? <a href={call} className="hidden items-center gap-2 whitespace-nowrap hover:underline xl:inline-flex"><Phone className="size-4" aria-hidden="true" />{site.phone}</a> : null}
            <Link href={`${base}#enquiry`} className="hidden h-10 items-center rounded-lg bg-action px-4 whitespace-nowrap text-white! hover:bg-action-hover md:inline-flex">Enquire now</Link>
            <SiteMenu links={links} />
          </nav>
        </div>
      </header>

      {children}

      <footer className="bg-brand-navy-deep text-white/75">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 text-sm leading-7 sm:grid-cols-2 sm:px-8 lg:grid-cols-[1.4fr_1fr_1.2fr_1fr]">
          <div>
            <p className="text-lg font-bold text-white">{site.name}</p>
            {site.office_address ? <p className="mt-2 max-w-xs whitespace-pre-line">{site.office_address}</p> : null}
            {site.rera_number ? <p className="mt-2 break-words">RERA agent registration {site.rera_number}</p> : null}
          </div>
          <ul>{links.map(([label, href]) => <li key={href}><Link href={href} className="hover:text-white hover:underline">{label}</Link></li>)}</ul>
          {site.projects.length ? <ul>{site.projects.slice(0, 7).map((one) => <li key={one.id}><Link href={`${base}/projects/${one.slug}`} className="hover:text-white hover:underline">{one.name}</Link></li>)}</ul> : null}
          <ul>
            {call ? <li><a href={call} className="hover:text-white hover:underline">{site.phone}</a></li> : null}
            {chat ? <li><a href={chat} target="_blank" rel="noreferrer" className="hover:text-white hover:underline">WhatsApp</a></li> : null}
            {site.email ? <li><a href={`mailto:${site.email}`} className="break-all hover:text-white hover:underline">{site.email}</a></li> : null}
            {site.instagram ? <li><a href={`https://www.instagram.com/${site.instagram}/`} target="_blank" rel="noreferrer" className="hover:text-white hover:underline">Instagram</a></li> : null}
          </ul>
          <p className="border-t border-white/10 pt-6 sm:col-span-2 lg:col-span-4">Prices and availability can change. Please confirm with us before you decide. Website by <a href={JAAGTA} className="font-semibold text-white hover:underline">Jaagta</a></p>
        </div>
      </footer>

      <nav aria-label="Contact" className="fixed inset-x-0 bottom-0 z-30 flex gap-2 border-t border-brand-navy/10 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden">
        <Link href={`${base}#enquiry`} className="flex h-12 flex-1 items-center justify-center rounded-lg bg-action font-semibold whitespace-nowrap text-white!">Enquire now</Link>
        {chat ? <a href={chat} target="_blank" rel="noreferrer" className="flex h-12 flex-1 items-center justify-center gap-1.5 rounded-lg bg-brand-gold font-semibold text-brand-navy-deep!"><MessageCircle className="size-5" aria-hidden="true" />WhatsApp</a> : null}
        {call ? <a href={call} aria-label={`Call ${site.phone}`} className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-brand-navy/20"><Phone className="size-5" aria-hidden="true" /></a> : null}
      </nav>
    </div>
  )
}
