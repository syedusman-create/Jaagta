import type { Metadata } from 'next'
import { Manrope } from 'next/font/google'

import './globals.css'

const manrope = Manrope({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
})

export const metadata: Metadata = {
  // Sign-in and private pages stay out of search engines. Pages to be found say so with found() in lib/site/seo.ts.
  robots: { index: false, follow: true },
  title: {
    default: 'Jaagta Real Estate',
    template: '%s | Jaagta',
  },
  description:
    'Jaagta software for real estate agents: buyers, listings, matching and follow-ups.',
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