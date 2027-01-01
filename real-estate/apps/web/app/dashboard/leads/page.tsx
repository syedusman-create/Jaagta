import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Plus } from 'lucide-react'

import { buttonVariants } from '@/components/ui/button'
import LeadFilters from '@/components/leads/lead-filters'
import LeadList from '@/components/leads/lead-list'
import { createClient } from '@/lib/backend/server'
import type {
  LeadFilterTemperature,
  LeadListItem,
} from '@/lib/crm/leads/types'

const PAGE_SIZE = 20

type LeadsPageProps = {
  searchParams: Promise<{
    q?: string
    temperature?: string
    page?: string
  }>
}

export const metadata = {
  title: 'Buyers',
}

function parseTemperature(
  value: string | undefined,
): LeadFilterTemperature {
  if (
    value === 'hot' ||
    value === 'warm' ||
    value === 'cold'
  ) {
    return value
  }

  return 'all'
}

function parsePage(value: string | undefined) {
  const page = Number.parseInt(value ?? '1', 10)

  if (!Number.isFinite(page) || page < 1) {
    return 1
  }

  return page
}

function sanitizeSearch(value: string) {
  /*
   * PostgREST .or() expressions use a small filter syntax.
   * Remove characters that could alter that expression.
   */
  return value
    .trim()
    .replace(/[,%()]/g, ' ')
    .replace(/\s+/g, ' ')
    .slice(0, 100)
}

export default async function LeadsPage({
  searchParams,
}: LeadsPageProps) {
  const params = await searchParams

  const search = sanitizeSearch(
    params.q ?? '',
  )

  const temperature =
    parseTemperature(params.temperature)

  const requestedPage =
    parsePage(params.page)

  const backend = await createClient()

  /*
   * Resolve the authenticated CRM user.
   */
  const {
    data: claimsData,
    error: claimsError,
  } = await backend.auth.getClaims()

  if (claimsError) throw claimsError
  if (!claimsData?.claims?.sub) redirect('/login')

  const userId =
    claimsData.claims.sub

  const {
    data: currentUser,
    error: currentUserError,
  } = await backend
    .from('users')
    .select(
      'id, tenant_code, workspace_id, is_active',
    )
    .eq('id', userId)
    .maybeSingle()

  if (currentUserError) throw new Error(currentUserError.message)

  if (!currentUser || currentUser.is_active === false) redirect('/unauthorized')

  /*
   * lead_dashboard exposes tenant_id, so resolve the tenant UUID
   * from the authenticated user's tenant_code.
   */
  const {
    data: tenant,
    error: tenantError,
  } = await backend
    .from('tenants')
    .select('id')
    .eq(
      'tenant_code',
      currentUser.tenant_code,
    )
    .maybeSingle()

  if (tenantError) throw new Error(tenantError.message)

  if (!tenant) throw new Error('This agency could not be found.')

  const tenantId = tenant.id as string

  /*
   * Build the lead-dashboard query.
   */
  let query = backend
    .from('lead_dashboard')
    .select('*', {
      count: 'exact',
    })
    .eq('tenant_id', tenantId)
    .order('updated_at', {
      ascending: false,
    })

  if (temperature !== 'all') {
    query = query.eq(
      'temperature',
      temperature,
    )
  }

  if (search) {
    const escapedSearch =
      search.replace(/[,()\\]/g, ' ').replace(/[%_]/g, '\\$&')

    query = query.or(
      [
        `person_name.ilike.%${escapedSearch}%`,
        `phone.ilike.%${escapedSearch}%`,
        `email.ilike.%${escapedSearch}%`,
        `assigned_user_name.ilike.%${escapedSearch}%`,
      ].join(','),
    )
  }

  /*
   * First get the count so we can calculate the valid page range.
   *
   * The count is returned together with the paginated query,
   * so we initially request the requested page.
   */
  const initialFrom =
    (requestedPage - 1) * PAGE_SIZE

  const initialTo =
    initialFrom + PAGE_SIZE - 1

  const {
    data: initialLeads,
    count,
    error: leadsError,
  } = await query.range(
    initialFrom,
    initialTo,
  )

  if (leadsError) throw new Error(leadsError.message)

  const total = count ?? 0

  const totalPages = Math.max(
    1,
    Math.ceil(total / PAGE_SIZE),
  )

  /*
   * If someone manually requests a page beyond the end,
   * load the final valid page instead.
   */
  const page = Math.min(
    requestedPage,
    totalPages,
  )

  let leads = initialLeads ?? []

  if (page !== requestedPage) {
    const from =
      (page - 1) * PAGE_SIZE

    const to =
      from + PAGE_SIZE - 1

    const {
      data: correctedLeads,
      error: correctedError,
    } = await query.range(from, to)

    if (correctedError) throw new Error(correctedError.message)

    leads = correctedLeads ?? []
  }

  const leadItems =
    leads as LeadListItem[]

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Buyers</h1>
          <p className="mt-1 text-sm text-muted-foreground">Everyone looking to buy or rent, whoever has changed last first.</p>
        </div>
        <Link href="/dashboard/leads/new" className={buttonVariants()}>
          <Plus aria-hidden="true" /> Add a buyer
        </Link>
      </header>

      <section className="space-y-4">
        <LeadFilters
          search={search}
          temperature={temperature}
        />

        <LeadList
          leads={leadItems}
          page={page}
          totalPages={totalPages}
          total={total}
          search={search}
          temperature={temperature}
        />
      </section>
    </div>
  )
}