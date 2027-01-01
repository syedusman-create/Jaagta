'use server'

import { pageOf } from '@/lib/links'
import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'

import type { Tables } from '@realestate-crm/database'

import { createClient } from '@/lib/backend/server'
import { whatsappNumber } from '@/lib/site/types'
import type {
  Recommendation,
  ShareMatchesState,
} from '@/lib/crm/leads/types'

type MatchRow = {
  project_id: string
  project_name: string
  unit_id: string
  unit_number: string
  listing_id: string | null
  on_website: boolean
  price: number | null
  bedrooms: number | null
  bathrooms: number | null
  area_sqft: number | null
  facing: string | null
}

function text(value: FormDataEntryValue | null) {
  return typeof value === 'string'
    ? value.trim()
    : ''
}

function formatMoney(value: number | null) {
  if (value == null) {
    return 'Price on request'
  }

  if (value >= 10_000_000) {
    return `₹${(value / 10_000_000).toFixed(2)} Cr`
  }

  if (value >= 100_000) {
    return `₹${(value / 100_000).toFixed(1)} L`
  }

  return `₹${value.toLocaleString('en-IN')}`
}

export async function shareMatchedProperties(
  _state: ShareMatchesState,
  formData: FormData,
): Promise<ShareMatchesState> {
  const backend = await createClient()

  const { data: claims } =
    await backend.auth.getClaims()

  const userId = claims?.claims.sub

  if (!userId) {
    return {
      ok: false,
      message: 'Authentication required.',
    }
  }

  const leadId = text(formData.get('lead_id'))

  if (!leadId) {
    return {
      ok: false,
      message: 'The buyer is missing. Reload the page.',
    }
  }

  const rawMatches = formData
    .getAll('match')
    .map((value) =>
      typeof value === 'string'
        ? value
        : '',
    )
    .filter(Boolean)

  if (!rawMatches.length) {
    return {
      ok: false,
      message:
        'Choose at least one home to send.',
    }
  }

  const { data: lead, error: leadError } =
    await backend
      .from('leads')
      .select(
        'id, tenant_id, person_id, assigned_user_id',
      )
      .eq('id', leadId)
      .maybeSingle()

  if (leadError || !lead) {
    return {
      ok: false,
      message:
        'This buyer doesn’t exist, or isn’t yours to open.',
    }
  }

  if (
    lead.assigned_user_id &&
    lead.assigned_user_id !== userId
  ) {
    const { data: canManage } =
      await backend.rpc(
        'crm_can_manage_tenant',
      )

    if (!canManage) {
      return {
        ok: false,
        message:
          'You can only send homes to buyers assigned to you.',
      }
    }
  }

  const parsed = rawMatches
    .map((value) => {
      const [
        projectId,
        unitId,
        listingId,
      ] = value.split('|')

      return {
        projectId,
        unitId: unitId || null,
        listingId: listingId || null,
      }
    })
    .filter(
      (
        item,
      ): item is {
        projectId: string
        unitId: string
        listingId: string | null
      } =>
        Boolean(
          item.projectId &&
            item.unitId,
        ),
    )

  if (!parsed.length) {
    return {
      ok: false,
      message: 'The homes you chose couldn’t be read. Reload the page.',
    }
  }

  const unitIds = parsed.map(
    (item) => item.unitId,
  )

  const listingIds = parsed
    .map((item) => item.listingId)
    .filter(
      (id): id is string =>
        Boolean(id),
    )

  const projectIds = parsed.map(
    (item) => item.projectId,
  )

  const [
    unitsResult,
    listingsResult,
    projectsResult,
    phoneResult,
  ] = await Promise.all([
    backend
      .from('units')
      .select(
        'id, project_id, unit_number, bedrooms, bathrooms, super_builtup_area_sqft, asking_price, facing, status',
      )
      .in('id', unitIds),

    listingIds.length
      ? backend
          .from('listings')
          .select(
            'id, unit_id, asking_price, rent_amount, status, show_on_website',
          )
          .in('id', listingIds)
      : Promise.resolve({
          data: [] as Pick<
            Tables<'listings'>,
            | 'id'
            | 'unit_id'
            | 'asking_price'
            | 'rent_amount'
            | 'status'
            | 'show_on_website'
          >[],
          error: null,
        }),

    backend
      .from('projects')
      .select('id, name')
      .in('id', projectIds),

    backend
      .from('person_phones')
      .select('normalized_phone')
      .eq(
        'person_id',
        lead.person_id,
      )
      .eq('is_primary', true)
      .maybeSingle(),
  ])

  if (unitsResult.error) {
    return {
      ok: false,
      message: unitsResult.error.message,
    }
  }

  if (listingsResult.error) {
    return {
      ok: false,
      message: listingsResult.error.message,
    }
  }

  if (projectsResult.error) {
    return {
      ok: false,
      message: projectsResult.error.message,
    }
  }

  const projectById = new Map(
    (projectsResult.data ?? []).map(
      (project) => [
        project.id,
        project,
      ],
    ),
  )

  const listingById = new Map(
    (listingsResult.data ?? []).map(
      (listing) => [
        listing.id,
        listing,
      ],
    ),
  )

  const unitById = new Map(
    (unitsResult.data ?? []).map(
      (unit) => [
        unit.id,
        unit,
      ],
    ),
  )

  const verified: MatchRow[] = []

  for (const item of parsed) {
    const unit = unitById.get(
      item.unitId,
    )

    const listing = item.listingId
      ? listingById.get(
          item.listingId,
        )
      : null

    const project =
      projectById.get(
        item.projectId,
      )

    if (
      !project ||
      !unit ||
      unit.project_id !== project.id
    ) {
      continue
    }

    if (
      unit.status !== 'available' &&
      unit.status !== 'reserved'
    ) {
      continue
    }

    if (
      listing &&
      listing.unit_id !== unit.id
    ) {
      continue
    }

    verified.push({
      project_id: project.id,
      project_name: project.name,
      unit_id: unit.id,
      unit_number: unit.unit_number,
      listing_id: listing?.id ?? null,
      on_website: Boolean(listing?.show_on_website && listing.status === 'active' && unit.status === 'available'),
      price:
        listing?.rent_amount ??
        listing?.asking_price ??
        unit.asking_price,
      bedrooms: unit.bedrooms,
      bathrooms: unit.bathrooms,
      area_sqft:
        unit.super_builtup_area_sqft,
      facing: unit.facing,
    })
  }

  if (!verified.length) {
    return {
      ok: false,
      message:
        'None of the homes you chose is available now.',
    }
  }

  const phone =
    phoneResult.data?.normalized_phone

  if (!phone) {
    return {
      ok: false,
      message:
        'This buyer has no phone number.',
    }
  }

  // A link to the home's own page when it is on the website. The unit number stays out.
  const { data: site } = await backend.from('agency_sites').select('slug, is_published').maybeSingle()
  const from = await headers()
  const host = from.get('x-forwarded-host') ?? from.get('host')
  const messageBody = [
    `Hello, here ${verified.length === 1 ? 'is a home' : `are ${verified.length} homes`} that may suit you:`,
    '',
    ...verified.flatMap((match, index) => [
      `${index + 1}. ${[match.bedrooms ? `${match.bedrooms} BHK` : null, match.project_name].filter(Boolean).join(', ')}, ${formatMoney(match.price)}`,
      ...(site?.is_published && match.on_website && host ? [`https://${host}${pageOf(site.slug, `/homes/${match.listing_id}`)}`] : []),
    ]),
    '',
    'Which of these would you like to visit?',
  ].join('\n')

  const { data: share, error: shareError } =
    await backend
      .from('communication_shares')
      .insert({
        tenant_id: lead.tenant_id,
        lead_id: lead.id,
        person_id: lead.person_id,
        agent_id: userId,
        channel: 'whatsapp',
        message_body: messageBody,
      })
      .select('id')
      .single()

  if (shareError || !share) {
    return {
      ok: false,
      message:
        shareError?.message ??
        'Unable to create share record.',
    }
  }

  const itemRows = verified.map(
    (match) => ({
      share_id: share.id,
      project_id: match.project_id,
      unit_id: match.unit_id,
      listing_id: match.listing_id,
    }),
  )

  const { error: itemError } =
    await backend
      .from('communication_share_items')
      .insert(itemRows)

  if (itemError) {
    return {
      ok: false,
      message: itemError.message,
    }
  }

  const interactionRows = verified.map(
    (match) => ({
      tenant_id: lead.tenant_id,
      person_id: lead.person_id,
      lead_id: lead.id,
      project_id: match.project_id,
      unit_id: match.unit_id,
      listing_id: match.listing_id,
      interaction_type: 'shared' as const,
      source: 'whatsapp',
      agent_id: userId,
      notes: `Shared via CRM WhatsApp share ${share.id}`,
    }),
  )

  const {
    error: interactionError,
  } = await backend
    .from('property_interactions')
    .insert(interactionRows)

  if (interactionError) {
    return {
      ok: false,
      message:
        interactionError.message,
    }
  }

  revalidatePath(
    `/dashboard/leads/${lead.id}`,
  )

  const whatsappUrl =
    `https://wa.me/${whatsappNumber(phone)}` +
    `?text=${encodeURIComponent(messageBody)}`

  return {
    ok: true,
    message: `${verified.length} propert${
      verified.length === 1
        ? 'y'
        : 'ies'
    } share recorded.`,
    whatsappUrl,
  }
}