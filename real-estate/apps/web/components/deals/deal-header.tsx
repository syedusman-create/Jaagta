import Link from 'next/link'

import { buttonVariants } from '@/components/ui/button'

export function DealHeader() {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Sales</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Every buyer who has reached a stage. Open one to change the stage, the home or the price. “Likely to close” counts each open sale by its chance of closing.
        </p>
      </div>
      <Link href="/dashboard/leads" className={buttonVariants({ variant: 'outline' })}>
        All buyers
      </Link>
    </div>
  )
}
