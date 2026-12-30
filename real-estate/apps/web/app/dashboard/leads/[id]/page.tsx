import { notFound } from 'next/navigation'

import { createClient } from '@/lib/backend/server'
import { formatRupees } from '@/lib/utils'

import LeadCallHistory from '@/components/leads/lead-call-history'
import LeadEditor from '@/components/leads/lead-editor'
import { LeadSale } from '@/components/leads/lead-sale'
import { SiteVisits } from '@/components/visits/site-visits'
import { LogCall } from '@/components/leads/log-call'
import LeadHeader from '@/components/leads/lead-header'
import LeadMetrics from '@/components/leads/lead-metrics'
import LeadNextActions from '@/components/leads/lead-next-actions'
import LeadPropertyMatches from '@/components/leads/lead-property-matches'
import LeadTimeline from '@/components/leads/lead-timeline'
import ShareMatches from '@/components/leads/share-matches'

import {
  refreshRecommendations,
  reassignLead,
  updateLead,
  updateRequirement,
} from './actions'
import { shareMatchedProperties } from './share-actions'

type Params = {
  id: string
}

export default async function LeadDetailPage({
  params,
}: {
  params: Promise<Params>
}) {
  const { id } = await params
  const backend = await createClient()

  /*
   * Load the lead first.
   *
   * RLS remains the security boundary. If the current user cannot
   * access the lead, this query returns no row.
   */
  const {
    data: lead,
    error: leadError,
  } = await backend
    .from('leads')
    .select('*')
    .eq('id', id)
    .maybeSingle()

  // 22P02: the address holds something that is not an id
  if (leadError && leadError.code !== '22P02') {
    throw new Error(leadError.message)
  }

  if (!lead) {
    notFound()
  }

  const [
    personResult,
    phoneResult,
    requirementResult,
    callsResult,
    tasksResult,
    stagesResult,
    activityResult,
    recommendationsResult,
    agentsResult,
    assignedUserResult,
    manageResult,
    emailResult,
    dealResult,
    homesResult,
    projectsResult,
    visitsResult,
  ] = await Promise.all([
    backend
      .from('people')
      .select('*')
      .eq('id', lead.person_id)
      .maybeSingle(),

    backend
      .from('person_phones')
      .select('*')
      .eq('person_id', lead.person_id)
      .order('is_primary', {
        ascending: false,
      })
      .order('created_at', {
        ascending: true,
      })
      .limit(1)
      .maybeSingle(),

    backend
      .from('requirements')
      .select('*')
      .eq('lead_id', id)
      .eq('is_active', true)
      .order('created_at', {
        ascending: false,
      })
      .limit(1)
      .maybeSingle(),

    backend
      .from('calls')
      .select('*')
      .eq('lead_id', id)
      .order('started_at', {
        ascending: false,
      })
      .limit(30),

    backend
      .from('tasks')
      .select('*')
      .eq('lead_id', id)
      .order('scheduled_at', {
        ascending: true,
      })
      .limit(30),

    lead.pipeline_id
      ? backend
          .from('pipeline_stages')
          .select('*')
          .eq(
            'pipeline_id',
            lead.pipeline_id,
          )
          .order('display_order', {
            ascending: true,
          })
      : Promise.resolve({
          data: [],
          error: null,
        }),

    backend
      .from('lead_activity_timeline')
      .select('*')
      .eq('lead_id', id)
      .order('occurred_at', {
        ascending: false,
      })
      .limit(100),

    backend.rpc(
      'get_property_recommendations',
      {
        p_lead_id: id,
        p_limit: 20,
      },
    ),

    backend
      .from('users')
      .select('id, full_name, role')
      .eq('is_active', true)
      .order('full_name', {
        ascending: true,
      }),

    lead.assigned_user_id
      ? backend
          .from('users')
          .select('id, full_name, role')
          .eq(
            'id',
            lead.assigned_user_id,
          )
          .maybeSingle()
      : Promise.resolve({
          data: null,
          error: null,
        }),

    backend.rpc(
      'crm_can_manage_tenant',
    ),

    backend
      .from('person_emails')
      .select('email')
      .eq('person_id', lead.person_id)
      .order('is_primary', { ascending: false })
      .limit(1)
      .maybeSingle(),

    backend.from('deals').select('*').eq('lead_id', id).maybeSingle(),

    backend
      .from('units')
      .select('id, unit_number, bedrooms, asking_price, status, project_id')
      .in('status', ['available', 'reserved'])
      .order('created_at', { ascending: false })
      .limit(500),

    backend.from('projects').select('id, name').limit(1000),

    backend.from('visit_list').select('*').eq('lead_id', id).order('starts_at', { ascending: false }).limit(50),
  ])

  if (personResult.error) {
    throw new Error(personResult.error.message)
  }

  if (!personResult.data) {
    notFound()
  }

  if (phoneResult.error) {
    throw new Error(
      phoneResult.error.message,
    )
  }

  if (requirementResult.error) {
    throw new Error(
      requirementResult.error.message,
    )
  }

  if (callsResult.error) {
    throw new Error(
      callsResult.error.message,
    )
  }

  if (tasksResult.error) {
    throw new Error(
      tasksResult.error.message,
    )
  }

  if (stagesResult.error) {
    throw new Error(
      stagesResult.error.message,
    )
  }

  if (activityResult.error) {
    throw new Error(
      activityResult.error.message,
    )
  }

  if (recommendationsResult.error) {
    throw new Error(
      recommendationsResult.error.message,
    )
  }

  if (agentsResult.error) {
    throw new Error(
      agentsResult.error.message,
    )
  }

  if (assignedUserResult.error) {
    throw new Error(
      assignedUserResult.error.message,
    )
  }

  if (manageResult.error) {
    throw new Error(
      manageResult.error.message,
    )
  }

  const otherError = dealResult.error ?? homesResult.error ?? projectsResult.error ?? visitsResult.error ?? emailResult.error
  if (otherError) {
    throw new Error(otherError.message)
  }

  const person = personResult.data
  const deal = dealResult.data ?? null

  const projectNames = new Map<string, string>(
    (projectsResult.data ?? []).map((project: any) => [project.id, project.name]),
  )

  // The home of a closed sale is no longer among the available ones
  let homes = homesResult.data ?? []
  if (deal?.unit_id && !homes.some((home: { id: string }) => home.id === deal.unit_id)) {
    const { data, error } = await backend
      .from('units')
      .select('id, unit_number, bedrooms, asking_price, status, project_id')
      .eq('id', deal.unit_id)
    if (error) throw new Error(error.message)
    homes = [...(data ?? []), ...homes]
  }

  const homeOptions = homes.map((home: any) => ({
    id: home.id as string,
    label: [
      projectNames.get(home.project_id),
      home.unit_number,
      home.bedrooms ? `${home.bedrooms} BHK` : null,
      home.asking_price ? formatRupees(home.asking_price) : null,
      home.status === 'available' ? null : home.status,
    ]
      .filter(Boolean)
      .join(' · '),
  }))

  const primaryPhone =
    phoneResult.data ?? null

  const requirement =
    requirementResult.data ?? null

  const now = Date.now()
  const nextTask = (tasksResult.data ?? []).find(
    (task: { status: string; scheduled_at: string }) =>
      ['pending', 'in_progress'].includes(task.status) && new Date(task.scheduled_at).getTime() >= now,
  )

  const calls =
    callsResult.data ?? []

  const tasks =
    tasksResult.data ?? []

  const stages =
    stagesResult.data ?? []

  const activities =
    activityResult.data ?? []

  const recommendations =
    recommendationsResult.data ?? []

  const agents =
    agentsResult.data ?? []

  const assignedUser =
    assignedUserResult.data ?? null

  const canManage =
    manageResult.data === true

  const currentStage =
    stages.find(
      (stage) =>
        stage.id === lead.status_id,
    ) ?? null

  return (
    <div className="space-y-6">
      <LeadHeader
        name={person.display_name}
        phone={
          primaryPhone?.phone_number ??
          null
        }
        email={emailResult.data?.email ?? null}
        temperature={lead.temperature}
        priority={lead.priority}
        stage={currentStage?.name ?? null}
        owner={
          assignedUser?.full_name ??
          null
        }
      />

      <LeadMetrics
        score={lead.lead_score}
        calls={calls.length}
        lastContact={
          lead.last_contact_at
        }
        nextFollowup={
          nextTask?.scheduled_at ?? null
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(360px,1fr)]">
        <div className="space-y-6">
          <LeadSale
            leadId={id}
            stageId={lead.status_id}
            deal={deal}
            stages={stages}
            homes={homeOptions}
          />

          <SiteVisits leadId={id} visits={visitsResult.data ?? []} homes={homeOptions} closed={Boolean(lead.closed_at)} />

          <LeadEditor
            lead={lead}
            requirement={requirement}
            agents={agents}
            canManage={canManage}
            updateLead={updateLead}
            updateRequirement={
              updateRequirement
            }
            reassignLead={reassignLead}
          />

          <LeadPropertyMatches
            matches={recommendations}
          />

          <LeadCallHistory
            calls={calls}
          />

          <LeadTimeline
            activities={activities}
          />
        </div>

        <div className="space-y-6">
          <LogCall leadId={id} />

          <LeadNextActions
            leadId={id}
            tasks={tasks}
          />

          <div className="rounded-xl border bg-card p-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="font-semibold">
                  Homes that match
                </h2>

                <p className="mt-1 text-sm text-muted-foreground">
                  Compares what the buyer wants with your available homes.
                </p>
              </div>

              <form
                action={async () => {
                  'use server'

                  await refreshRecommendations(
                    id,
                  )
                }}
              >
                <button
                  type="submit"
                  className="rounded-md border px-3 py-2 text-sm font-medium hover:bg-accent"
                >
                  Find homes
                </button>
              </form>
            </div>
          </div>

          <div className="rounded-xl border bg-card p-5">
            <h2 className="mb-4 font-semibold">
              Send homes on WhatsApp
            </h2>

            <ShareMatches
              leadId={id}
              phone={
                primaryPhone?.normalized_phone ??
                null
              }
              matches={recommendations}
              action={
                shareMatchedProperties
              }
            />
          </div>
        </div>
      </div>
    </div>
  )
}