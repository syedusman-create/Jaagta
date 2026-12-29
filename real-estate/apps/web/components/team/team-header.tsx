import Link from 'next/link'

import { Button, buttonVariants } from '@/components/ui/button'

export function TeamHeader() {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-sm font-medium text-muted-foreground">
          Organization
        </p>

        <h1 className="text-2xl font-semibold tracking-tight">
          Team
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Invite your sales team and manage their roles and access.
        </p>
      </div>

      <Link
        href="/dashboard/team#add-team-member"
        className={buttonVariants()}
      >
        Invite someone
      </Link>
    </div>
  )
}