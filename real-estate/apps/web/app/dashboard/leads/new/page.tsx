import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

import { LeadCreateForm } from '@/components/leads/lead-create-form'
import { getLeadCreateUsers } from '@/lib/crm/leads/create-actions'

export const metadata = {
  title: 'Add a buyer',
}

export default async function CreateLeadPage() {
  const context = await getLeadCreateUsers()

  if (!context.ok || !context.currentUserId) {
    return (
      <div className="mx-auto w-full max-w-3xl">
        <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-6">
          <h1 className="text-lg font-semibold text-foreground">
            You can’t add a buyer yet
          </h1>

          <p className="mt-2 text-sm text-muted-foreground">
            {context.message ??
              'Your account isn’t ready to add buyers.'}
          </p>

          <div className="mt-5">
            <Link
              href="/dashboard/leads"
              className="inline-flex h-9 items-center justify-center rounded-md px-3 text-sm font-medium transition-colors hover:bg-muted"
            >
              <ArrowLeft className="mr-2 size-4" />
              Back to buyers
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Add a buyer</h1>
        <p className="mt-1 text-sm text-muted-foreground">You can add what they want to buy on their page afterwards.</p>
      </header>

      <LeadCreateForm
        currentUserId={context.currentUserId}
        canAssign={context.canAssign}
        users={context.users}
      />
    </div>
  )
}