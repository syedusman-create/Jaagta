import type { Metadata } from 'next'
import { Manrope } from 'next/font/google'

import { CLINICS } from '@/lib/links'

import './globals.css'

const manrope = Manrope({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
})

export const metadata: Metadata = {
  metadataBase: new URL(CLINICS),
  // Sign-in, booking and patients' pages stay out of search engines. Pages to be found say so with found() in lib/seo.ts.
  robots: { index: false, follow: true },
  title: {
    default: 'Jaagta Clinics',
    template: '%s | Jaagta',
  },
  description:
    'Jaagta software for clinics and home-visit professionals: booking, treatment plans and repeat visits.',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      className={manrope.variable}
      suppressHydrationWarning
    >
      <body>{children}</body>
    </html>
  )
}