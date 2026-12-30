import Link from 'next/link'

import { buttonVariants } from '@/components/ui/button'

export default function NotFound() {
  return (
    <div className="max-w-md space-y-4 rounded-xl border bg-card p-6">
      <h1 className="text-xl">This is not here any more</h1>
      <p className="text-sm leading-6 text-muted-foreground">It may have been removed, or it belongs to a colleague’s patient.</p>
      <Link href="/dashboard" className={buttonVariants({ size: 'lg' })}>Go to today</Link>
    </div>
  )
}
