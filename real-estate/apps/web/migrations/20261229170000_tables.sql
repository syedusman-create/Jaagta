-- Jaagta Real Estate: tables.
--
-- Every row belongs to one tenant (an agency or a solo agent). tenant_id is
-- filled in from the signed-in user, and the composite foreign keys
-- (x_id, tenant_id) make it impossible to link rows of two tenants.
-- User ids are text because auth.uid() returns text.

create schema private;

create type public.crm_call_outcome as enum ('connected','not_connected','busy','no_answer','wrong_number','voicemail','callback_requested');
create type public.crm_furnishing as enum ('unfurnished','semi_furnished','fully_furnished');
create type public.crm_lead_priority as enum ('low','normal','high','urgent');
create type public.crm_lead_temperature as enum ('cold','warm','hot');
create type public.crm_listing_status as enum ('draft','active','reserved','under_offer','closed','expired','withdrawn');
create type public.crm_listing_type as enum ('primary_sale','resale','rent','lease');
create type public.crm_location_type as enum ('country','state','city','zone','locality','sub_locality','micro_market','landmark');
create type public.crm_person_status as enum ('active','inactive','do_not_contact','merged');
create type public.crm_project_status as enum ('upcoming','pre_launch','launched','under_construction','ready_to_move','completed','sold_out','inactive');
create type public.crm_property_category as enum ('primary_sale','resale','rental');
create type public.crm_property_interaction as enum ('viewed','shared','clicked','interested','shortlisted','rejected','visited','enquired','offered','purchased');
create type public.crm_property_type as enum ('apartment','villa','plot','independent_house','row_house','commercial','office','retail','other');
create type public.crm_purpose_type as enum ('end_use','investment','rental_income','resale');
create type public.crm_requirement_type as enum ('buy','rent','resale','lease');
create type public.crm_task_status as enum ('pending','in_progress','completed','cancelled','skipped');
create type public.crm_task_type as enum ('call','followup','callback','send_properties','confirm_viewing','viewing_followup','send_documents','negotiation','custom');
create type public.crm_unit_status as enum ('available','reserved','sold','leased','under_maintenance','off_market');
create type public.deal_stage_type as enum ('qualification','viewing','offer_made','under_contract','closed_won','closed_lost');

-- Tenants and their people -------------------------------------------------

create table public.tenants (
  id uuid primary key default gen_random_uuid(),
  tenant_code text not null unique,
  name text not null check (length(trim(name)) between 1 and 120),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, tenant_code)
);

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  slug text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, slug),
  unique (id, tenant_id)
);

create table public.users (
  id text primary key references auth."user"(id) on delete cascade,
  tenant_id uuid not null,
  tenant_code text not null,
  workspace_id uuid,
  full_name text not null check (length(trim(full_name)) between 1 and 120),
  email text,
  phone text,
  role text not null default 'agent' check (role in ('admin','manager','team_lead','agent','broker')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, tenant_id),
  foreign key (tenant_id, tenant_code) references public.tenants(id, tenant_code) on delete cascade,
  foreign key (workspace_id, tenant_id) references public.workspaces(id, tenant_id) on delete set null (workspace_id)
);
create index users_tenant_idx on public.users (tenant_id, is_active);

-- Who the signed-in person is. SECURITY DEFINER so that the policies on
-- public.users can use them. An inactive user or tenant gets nothing.
create function public.crm_current_tenant_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select u.tenant_id from public.users u join public.tenants t on t.id = u.tenant_id
  where u.id = (select auth.uid()) and u.is_active and t.is_active
$$;

create function public.crm_current_user_role() returns text
language sql stable security definer set search_path = '' as $$
  select u.role from public.users u join public.tenants t on t.id = u.tenant_id
  where u.id = (select auth.uid()) and u.is_active and t.is_active
$$;

create function public.crm_can_manage_tenant() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select public.crm_current_user_role()) in ('admin','manager','team_lead'), false)
$$;

create table public.team_invites (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.crm_current_tenant_id() references public.tenants(id) on delete cascade,
  code text not null unique default replace(gen_random_uuid()::text, '-', ''),
  full_name text not null,
  email text,
  phone text,
  role text not null default 'agent' check (role in ('admin','manager','team_lead','agent','broker')),
  created_by text default auth.uid() references auth."user"(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_by text references auth."user"(id) on delete set null,
  accepted_at timestamptz
);
create index team_invites_tenant_idx on public.team_invites (tenant_id, created_at desc);
create index team_invites_created_by_idx on public.team_invites (created_by);
create index team_invites_accepted_by_idx on public.team_invites (accepted_by);

-- Pipeline -----------------------------------------------------------------

create table public.pipelines (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.crm_current_tenant_id() references public.tenants(id) on delete cascade,
  name text not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  unique (id, tenant_id)
);
create unique index pipelines_one_default_idx on public.pipelines (tenant_id) where is_default;
create index pipelines_tenant_idx on public.pipelines (tenant_id);

create table public.pipeline_stages (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.crm_current_tenant_id() references public.tenants(id) on delete cascade,
  pipeline_id uuid not null,
  name text not null,
  stage_type public.deal_stage_type not null,
  display_order integer not null default 0,
  win_probability numeric check (win_probability between 0 and 100),
  created_at timestamptz not null default now(),
  unique (id, tenant_id),
  foreign key (pipeline_id, tenant_id) references public.pipelines(id, tenant_id) on delete cascade
);
create index pipeline_stages_pipeline_idx on public.pipeline_stages (pipeline_id, display_order);
create index pipeline_stages_tenant_idx on public.pipeline_stages (tenant_id);

-- Inventory ----------------------------------------------------------------

create table public.locations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.crm_current_tenant_id() references public.tenants(id) on delete cascade,
  parent_location_id uuid,
  name text not null,
  slug text not null,
  location_type public.crm_location_type not null,
  city text, state text, country text,
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  aliases text[] not null default '{}',
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, tenant_id),
  foreign key (parent_location_id, tenant_id) references public.locations(id, tenant_id) on delete set null (parent_location_id)
);
create index locations_tenant_name_idx on public.locations (tenant_id, lower(name));
create index locations_parent_idx on public.locations (parent_location_id);

create table public.developers (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.crm_current_tenant_id() references public.tenants(id) on delete cascade,
  name text not null,
  slug text not null,
  description text, website text, logo_url text, headquarters text,
  established_year integer,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, slug),
  unique (id, tenant_id)
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.crm_current_tenant_id() references public.tenants(id) on delete cascade,
  developer_id uuid,
  location_id uuid,
  name text not null,
  slug text not null,
  property_category public.crm_property_category not null default 'primary_sale',
  property_type public.crm_property_type not null default 'apartment',
  status public.crm_project_status not null default 'upcoming',
  address_line_1 text, address_line_2 text, city text, state text, postal_code text,
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  land_area_sqft numeric, total_units integer, total_towers integer, total_floors integer,
  launch_date date, possession_date date,
  rera_number text, description text, highlights text,
  price_min numeric, price_max numeric,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, slug),
  unique (id, tenant_id),
  foreign key (developer_id, tenant_id) references public.developers(id, tenant_id) on delete set null (developer_id),
  foreign key (location_id, tenant_id) references public.locations(id, tenant_id) on delete set null (location_id)
);
create index projects_developer_idx on public.projects (developer_id);
create index projects_location_idx on public.projects (location_id);

create table public.project_phases (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.crm_current_tenant_id() references public.tenants(id) on delete cascade,
  project_id uuid not null,
  name text not null,
  phase_number integer,
  status public.crm_project_status not null default 'upcoming',
  description text, rera_number text,
  launch_date date, possession_date date,
  land_area_sqft numeric, total_units integer,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, tenant_id),
  foreign key (project_id, tenant_id) references public.projects(id, tenant_id) on delete cascade
);
create index project_phases_project_idx on public.project_phases (project_id);
create index project_phases_tenant_idx on public.project_phases (tenant_id);

create table public.project_towers (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.crm_current_tenant_id() references public.tenants(id) on delete cascade,
  phase_id uuid not null,
  name text not null,
  tower_code text,
  status public.crm_project_status not null default 'upcoming',
  total_floors integer, total_units integer,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, tenant_id),
  foreign key (phase_id, tenant_id) references public.project_phases(id, tenant_id) on delete cascade
);
create index project_towers_phase_idx on public.project_towers (phase_id);
create index project_towers_tenant_idx on public.project_towers (tenant_id);

create table public.project_configurations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.crm_current_tenant_id() references public.tenants(id) on delete cascade,
  project_id uuid not null,
  phase_id uuid,
  configuration_name text not null,
  bedrooms numeric,               -- empty for plots and offices; 2.5 BHK is common
  bathrooms numeric,
  carpet_area_min numeric, carpet_area_max numeric,
  builtup_area_min numeric, builtup_area_max numeric,
  super_builtup_area_min numeric, super_builtup_area_max numeric,
  price_min numeric, price_max numeric,
  price_per_sqft_min numeric, price_per_sqft_max numeric,
  total_available_units integer not null default 0,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, tenant_id),
  foreign key (project_id, tenant_id) references public.projects(id, tenant_id) on delete cascade,
  foreign key (phase_id, tenant_id) references public.project_phases(id, tenant_id) on delete set null (phase_id)
);
create index project_configurations_project_idx on public.project_configurations (project_id, bedrooms);
create index project_configurations_phase_idx on public.project_configurations (phase_id);
create index project_configurations_tenant_idx on public.project_configurations (tenant_id);

-- Buyers -------------------------------------------------------------------

create table public.people (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.crm_current_tenant_id() references public.tenants(id) on delete cascade,
  workspace_id uuid,
  created_by text default auth.uid() references auth."user"(id) on delete set null,
  first_name text, last_name text,
  display_name text not null,
  occupation text, company_name text, preferred_language text, notes text,
  status public.crm_person_status not null default 'active',
  merged_into_person_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, tenant_id),
  foreign key (workspace_id, tenant_id) references public.workspaces(id, tenant_id) on delete set null (workspace_id),
  foreign key (merged_into_person_id, tenant_id) references public.people(id, tenant_id) on delete set null (merged_into_person_id)
);
create index people_tenant_idx on public.people (tenant_id);
create index people_created_by_idx on public.people (created_by);
create index people_merged_idx on public.people (merged_into_person_id);

create table public.person_phones (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.crm_current_tenant_id() references public.tenants(id) on delete cascade,
  person_id uuid not null,
  phone_number text not null,
  normalized_phone text not null,
  phone_type text not null default 'mobile',
  is_primary boolean not null default false,
  is_whatsapp boolean not null default false,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  unique (tenant_id, normalized_phone),
  foreign key (person_id, tenant_id) references public.people(id, tenant_id) on delete cascade
);
create index person_phones_person_idx on public.person_phones (person_id);

create table public.person_emails (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.crm_current_tenant_id() references public.tenants(id) on delete cascade,
  person_id uuid not null,
  email text not null,
  normalized_email text not null,
  email_type text not null default 'personal',
  is_primary boolean not null default false,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  unique (tenant_id, normalized_email),
  foreign key (person_id, tenant_id) references public.people(id, tenant_id) on delete cascade
);
create index person_emails_person_idx on public.person_emails (person_id);

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.crm_current_tenant_id() references public.tenants(id) on delete cascade,
  workspace_id uuid,
  person_id uuid not null,
  assigned_user_id text,
  pipeline_id uuid,
  status_id uuid,
  priority public.crm_lead_priority not null default 'normal',
  temperature public.crm_lead_temperature not null default 'cold',
  lead_score numeric,
  notes text, lost_reason text,
  first_contact_at timestamptz, last_contact_at timestamptz, next_followup_at timestamptz, closed_at timestamptz,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, tenant_id),
  foreign key (workspace_id, tenant_id) references public.workspaces(id, tenant_id) on delete set null (workspace_id),
  foreign key (person_id, tenant_id) references public.people(id, tenant_id) on delete cascade,
  foreign key (assigned_user_id, tenant_id) references public.users(id, tenant_id) on delete set null (assigned_user_id),
  foreign key (pipeline_id, tenant_id) references public.pipelines(id, tenant_id) on delete set null (pipeline_id),
  foreign key (status_id, tenant_id) references public.pipeline_stages(id, tenant_id) on delete set null (status_id)
);
create unique index leads_one_open_per_person_idx on public.leads (tenant_id, person_id) where closed_at is null;
create index leads_person_idx on public.leads (person_id);
create index leads_tenant_updated_idx on public.leads (tenant_id, updated_at desc);
create index leads_assigned_idx on public.leads (assigned_user_id);
create index leads_pipeline_idx on public.leads (pipeline_id);
create index leads_status_idx on public.leads (status_id);

create table public.requirements (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.crm_current_tenant_id() references public.tenants(id) on delete cascade,
  lead_id uuid not null,
  requirement_type public.crm_requirement_type not null,
  purpose public.crm_purpose_type,
  budget_min numeric, budget_max numeric,
  bedrooms_min numeric, bedrooms_max numeric, bathrooms_min numeric,
  area_min_sqft numeric, area_max_sqft numeric,
  furnishing public.crm_furnishing,
  parking_required integer,
  possession_before date,
  preferred_facing text, preferred_floor_min integer, preferred_floor_max integer,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, tenant_id),
  foreign key (lead_id, tenant_id) references public.leads(id, tenant_id) on delete cascade
);
create index requirements_lead_idx on public.requirements (lead_id, created_at desc);
create index requirements_tenant_idx on public.requirements (tenant_id);

create table public.requirement_locations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.crm_current_tenant_id() references public.tenants(id) on delete cascade,
  requirement_id uuid not null,
  location_id uuid not null,
  preference_level integer not null default 1,
  max_distance_km numeric,
  is_must_have boolean not null default false,
  created_at timestamptz not null default now(),
  unique (requirement_id, location_id),
  foreign key (requirement_id, tenant_id) references public.requirements(id, tenant_id) on delete cascade,
  foreign key (location_id, tenant_id) references public.locations(id, tenant_id) on delete cascade
);
create index requirement_locations_location_idx on public.requirement_locations (location_id);
create index requirement_locations_tenant_idx on public.requirement_locations (tenant_id);

-- Homes --------------------------------------------------------------------

create table public.units (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.crm_current_tenant_id() references public.tenants(id) on delete cascade,
  project_id uuid not null,
  phase_id uuid, tower_id uuid, configuration_id uuid, owner_person_id uuid,
  unit_number text not null,
  floor_number integer,
  carpet_area_sqft numeric, builtup_area_sqft numeric, super_builtup_area_sqft numeric, balcony_area_sqft numeric,
  bedrooms numeric, bathrooms numeric,
  facing text, parking_count integer,
  asking_price numeric, price_per_sqft numeric,
  status public.crm_unit_status not null default 'available',
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, unit_number),
  unique (id, tenant_id),
  foreign key (project_id, tenant_id) references public.projects(id, tenant_id) on delete cascade,
  foreign key (phase_id, tenant_id) references public.project_phases(id, tenant_id) on delete set null (phase_id),
  foreign key (tower_id, tenant_id) references public.project_towers(id, tenant_id) on delete set null (tower_id),
  foreign key (configuration_id, tenant_id) references public.project_configurations(id, tenant_id) on delete set null (configuration_id),
  foreign key (owner_person_id, tenant_id) references public.people(id, tenant_id) on delete set null (owner_person_id)
);
create index units_tenant_created_idx on public.units (tenant_id, created_at desc);
create index units_project_status_idx on public.units (project_id, status, asking_price);
create index units_phase_idx on public.units (phase_id);
create index units_tower_idx on public.units (tower_id);
create index units_configuration_idx on public.units (configuration_id);
create index units_owner_idx on public.units (owner_person_id);

create table public.listings (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.crm_current_tenant_id() references public.tenants(id) on delete cascade,
  unit_id uuid not null,
  agent_id text,
  listing_type public.crm_listing_type not null,
  status public.crm_listing_status not null default 'draft',
  asking_price numeric, rent_amount numeric, deposit_amount numeric, maintenance_amount numeric,
  available_from date,
  furnishing public.crm_furnishing,
  description text,
  published_at timestamptz, expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, tenant_id),
  foreign key (unit_id, tenant_id) references public.units(id, tenant_id) on delete cascade,
  foreign key (agent_id, tenant_id) references public.users(id, tenant_id) on delete set null (agent_id)
);
create index listings_unit_idx on public.listings (unit_id);
create index listings_agent_idx on public.listings (agent_id);
create index listings_tenant_created_idx on public.listings (tenant_id, created_at desc);

-- Work on a lead -----------------------------------------------------------

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.crm_current_tenant_id() references public.tenants(id) on delete cascade,
  workspace_id uuid,
  assigned_to text,
  lead_id uuid, person_id uuid,
  task_type public.crm_task_type not null,
  title text not null check (length(title) <= 200),
  description text,
  priority public.crm_lead_priority not null default 'normal',
  scheduled_at timestamptz not null,
  due_at timestamptz, completed_at timestamptz,
  status public.crm_task_status not null default 'pending',
  source_activity_id uuid,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (workspace_id, tenant_id) references public.workspaces(id, tenant_id) on delete set null (workspace_id),
  foreign key (assigned_to, tenant_id) references public.users(id, tenant_id) on delete set null (assigned_to),
  foreign key (lead_id, tenant_id) references public.leads(id, tenant_id) on delete cascade,
  foreign key (person_id, tenant_id) references public.people(id, tenant_id) on delete cascade
);
create index tasks_tenant_scheduled_idx on public.tasks (tenant_id, scheduled_at);
create index tasks_assigned_idx on public.tasks (assigned_to);
create index tasks_lead_idx on public.tasks (lead_id, scheduled_at desc);
create index tasks_person_idx on public.tasks (person_id);

create table public.calls (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.crm_current_tenant_id() references public.tenants(id) on delete cascade,
  workspace_id uuid,
  lead_id uuid not null, person_id uuid not null,
  agent_id text default auth.uid(),
  direction text not null default 'outbound' check (direction in ('outbound','inbound')),
  outcome public.crm_call_outcome not null,
  disposition text, sub_disposition text, notes text, recording_url text,
  started_at timestamptz not null default now(), ended_at timestamptz,
  duration_seconds integer,
  created_at timestamptz not null default now(),
  foreign key (workspace_id, tenant_id) references public.workspaces(id, tenant_id) on delete set null (workspace_id),
  foreign key (lead_id, tenant_id) references public.leads(id, tenant_id) on delete cascade,
  foreign key (person_id, tenant_id) references public.people(id, tenant_id) on delete cascade,
  foreign key (agent_id, tenant_id) references public.users(id, tenant_id) on delete set null (agent_id)
);
create index calls_lead_idx on public.calls (lead_id, started_at desc);
create index calls_tenant_idx on public.calls (tenant_id, started_at desc);
create index calls_person_idx on public.calls (person_id);
create index calls_agent_idx on public.calls (agent_id);

create table public.deals (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.crm_current_tenant_id() references public.tenants(id) on delete cascade,
  workspace_id uuid,
  lead_id uuid not null unique,
  owner_user_id text,
  pipeline_id uuid, stage_id uuid,
  deal_name text not null,
  deal_value numeric check (deal_value >= 0),
  probability integer check (probability between 0 and 100),
  expected_close_date date,
  status text not null default 'open' check (status in ('open','won','lost','paused')),
  lost_reason text, notes text,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (workspace_id, tenant_id) references public.workspaces(id, tenant_id) on delete set null (workspace_id),
  foreign key (lead_id, tenant_id) references public.leads(id, tenant_id) on delete cascade,
  foreign key (owner_user_id, tenant_id) references public.users(id, tenant_id) on delete set null (owner_user_id),
  foreign key (pipeline_id, tenant_id) references public.pipelines(id, tenant_id) on delete set null (pipeline_id),
  foreign key (stage_id, tenant_id) references public.pipeline_stages(id, tenant_id) on delete set null (stage_id)
);
create index deals_tenant_updated_idx on public.deals (tenant_id, updated_at desc);
create index deals_owner_idx on public.deals (owner_user_id);
create index deals_pipeline_idx on public.deals (pipeline_id);
create index deals_stage_idx on public.deals (stage_id);

create table public.communication_shares (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.crm_current_tenant_id() references public.tenants(id) on delete cascade,
  lead_id uuid, person_id uuid not null,
  agent_id text default auth.uid(),
  channel text not null,
  message_body text not null,
  created_at timestamptz not null default now(),
  unique (id, tenant_id),
  foreign key (lead_id, tenant_id) references public.leads(id, tenant_id) on delete cascade,
  foreign key (person_id, tenant_id) references public.people(id, tenant_id) on delete cascade,
  foreign key (agent_id, tenant_id) references public.users(id, tenant_id) on delete set null (agent_id)
);
create index communication_shares_lead_idx on public.communication_shares (lead_id, created_at desc);
create index communication_shares_tenant_idx on public.communication_shares (tenant_id);
create index communication_shares_person_idx on public.communication_shares (person_id);
create index communication_shares_agent_idx on public.communication_shares (agent_id);

create table public.communication_share_items (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.crm_current_tenant_id() references public.tenants(id) on delete cascade,
  share_id uuid not null,
  project_id uuid, unit_id uuid, listing_id uuid,
  created_at timestamptz not null default now(),
  foreign key (share_id, tenant_id) references public.communication_shares(id, tenant_id) on delete cascade,
  foreign key (project_id, tenant_id) references public.projects(id, tenant_id) on delete set null (project_id),
  foreign key (unit_id, tenant_id) references public.units(id, tenant_id) on delete set null (unit_id),
  foreign key (listing_id, tenant_id) references public.listings(id, tenant_id) on delete set null (listing_id)
);
create index communication_share_items_share_idx on public.communication_share_items (share_id);
create index communication_share_items_tenant_idx on public.communication_share_items (tenant_id);
create index communication_share_items_project_idx on public.communication_share_items (project_id);
create index communication_share_items_unit_idx on public.communication_share_items (unit_id);
create index communication_share_items_listing_idx on public.communication_share_items (listing_id);

create table public.property_interactions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.crm_current_tenant_id() references public.tenants(id) on delete cascade,
  person_id uuid not null, lead_id uuid,
  project_id uuid, unit_id uuid, listing_id uuid,
  agent_id text default auth.uid(),
  interaction_type public.crm_property_interaction not null,
  source text, notes text,
  created_at timestamptz not null default now(),
  foreign key (person_id, tenant_id) references public.people(id, tenant_id) on delete cascade,
  foreign key (lead_id, tenant_id) references public.leads(id, tenant_id) on delete cascade,
  foreign key (project_id, tenant_id) references public.projects(id, tenant_id) on delete set null (project_id),
  foreign key (unit_id, tenant_id) references public.units(id, tenant_id) on delete set null (unit_id),
  foreign key (listing_id, tenant_id) references public.listings(id, tenant_id) on delete set null (listing_id),
  foreign key (agent_id, tenant_id) references public.users(id, tenant_id) on delete set null (agent_id)
);
create index property_interactions_lead_idx on public.property_interactions (lead_id, created_at desc);
create index property_interactions_tenant_idx on public.property_interactions (tenant_id);
create index property_interactions_person_idx on public.property_interactions (person_id);
create index property_interactions_project_idx on public.property_interactions (project_id);
create index property_interactions_unit_idx on public.property_interactions (unit_id);
create index property_interactions_listing_idx on public.property_interactions (listing_id);
create index property_interactions_agent_idx on public.property_interactions (agent_id);

-- History and sources ------------------------------------------------------

create table public.lead_assignments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  lead_id uuid not null,
  assigned_to text not null,
  assigned_by text,
  assignment_type text not null default 'manual',
  reason text,
  started_at timestamptz not null default now(), ended_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (lead_id, tenant_id) references public.leads(id, tenant_id) on delete cascade,
  foreign key (assigned_to, tenant_id) references public.users(id, tenant_id) on delete cascade,
  foreign key (assigned_by, tenant_id) references public.users(id, tenant_id) on delete set null (assigned_by)
);
create index lead_assignments_lead_idx on public.lead_assignments (lead_id, started_at desc);
create index lead_assignments_tenant_idx on public.lead_assignments (tenant_id);
create index lead_assignments_to_idx on public.lead_assignments (assigned_to);
create index lead_assignments_by_idx on public.lead_assignments (assigned_by);

create table public.lead_status_history (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  lead_id uuid not null,
  from_status_id uuid, to_status_id uuid,
  changed_by text,
  reason text,
  created_at timestamptz not null default now(),
  foreign key (lead_id, tenant_id) references public.leads(id, tenant_id) on delete cascade,
  foreign key (from_status_id, tenant_id) references public.pipeline_stages(id, tenant_id) on delete set null (from_status_id),
  foreign key (to_status_id, tenant_id) references public.pipeline_stages(id, tenant_id) on delete set null (to_status_id),
  foreign key (changed_by, tenant_id) references public.users(id, tenant_id) on delete set null (changed_by)
);
create index lead_status_history_lead_idx on public.lead_status_history (lead_id, created_at desc);
create index lead_status_history_tenant_idx on public.lead_status_history (tenant_id);
create index lead_status_history_from_idx on public.lead_status_history (from_status_id);
create index lead_status_history_to_idx on public.lead_status_history (to_status_id);
create index lead_status_history_by_idx on public.lead_status_history (changed_by);

create table public.lead_sources (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.crm_current_tenant_id() references public.tenants(id) on delete cascade,
  name text not null,
  platform text not null,
  source_type text not null,
  configuration jsonb not null default '{}',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (tenant_id, name),
  unique (id, tenant_id)
);

create table public.lead_source_records (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.crm_current_tenant_id() references public.tenants(id) on delete cascade,
  lead_id uuid not null,
  source_id uuid not null,
  external_lead_id text, external_campaign_id text, external_ad_id text, external_form_id text,
  raw_payload jsonb not null default '{}',
  received_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  foreign key (lead_id, tenant_id) references public.leads(id, tenant_id) on delete cascade,
  foreign key (source_id, tenant_id) references public.lead_sources(id, tenant_id) on delete cascade
);
create index lead_source_records_lead_idx on public.lead_source_records (lead_id);
create index lead_source_records_source_idx on public.lead_source_records (source_id);
create index lead_source_records_tenant_idx on public.lead_source_records (tenant_id);

create table public.crm_import_jobs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.crm_current_tenant_id() references public.tenants(id) on delete cascade,
  workspace_id uuid,
  created_by text default auth.uid(),
  import_type text not null check (import_type in ('leads','properties')),
  file_name text not null,
  status text not null default 'uploaded' check (status in ('uploaded','ready','processing','completed','completed_with_errors','failed')),
  column_mapping jsonb not null default '{}',
  error_summary jsonb not null default '[]',
  total_rows integer not null default 0, valid_rows integer not null default 0, invalid_rows integer not null default 0,
  imported_rows integer not null default 0, skipped_rows integer not null default 0,
  started_at timestamptz, completed_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (workspace_id, tenant_id) references public.workspaces(id, tenant_id) on delete set null (workspace_id),
  foreign key (created_by, tenant_id) references public.users(id, tenant_id) on delete set null (created_by)
);
create index crm_import_jobs_tenant_idx on public.crm_import_jobs (tenant_id, created_at desc);
create index crm_import_jobs_created_by_idx on public.crm_import_jobs (created_by);

-- Matching -----------------------------------------------------------------

create table public.recommendation_runs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.crm_current_tenant_id() references public.tenants(id) on delete cascade,
  lead_id uuid not null, requirement_id uuid not null,
  algorithm_version text not null,
  query_snapshot jsonb not null default '{}',
  candidate_count integer not null default 0,
  created_at timestamptz not null default now(),
  unique (id, tenant_id),
  foreign key (lead_id, tenant_id) references public.leads(id, tenant_id) on delete cascade,
  foreign key (requirement_id, tenant_id) references public.requirements(id, tenant_id) on delete cascade
);
create index recommendation_runs_lead_idx on public.recommendation_runs (lead_id, created_at desc);
create index recommendation_runs_requirement_idx on public.recommendation_runs (requirement_id);
create index recommendation_runs_tenant_idx on public.recommendation_runs (tenant_id);

create table public.recommendation_results (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.crm_current_tenant_id() references public.tenants(id) on delete cascade,
  recommendation_run_id uuid not null,
  project_id uuid not null, unit_id uuid, listing_id uuid,
  rank integer not null,
  total_score numeric not null,
  budget_score numeric, location_score numeric, configuration_score numeric, size_score numeric, availability_score numeric, preference_score numeric,
  reasons jsonb not null default '{}',
  created_at timestamptz not null default now(),
  foreign key (recommendation_run_id, tenant_id) references public.recommendation_runs(id, tenant_id) on delete cascade,
  foreign key (project_id, tenant_id) references public.projects(id, tenant_id) on delete cascade,
  foreign key (unit_id, tenant_id) references public.units(id, tenant_id) on delete cascade,
  foreign key (listing_id, tenant_id) references public.listings(id, tenant_id) on delete cascade
);
create index recommendation_results_run_idx on public.recommendation_results (recommendation_run_id, rank);
create index recommendation_results_tenant_idx on public.recommendation_results (tenant_id);
create index recommendation_results_project_idx on public.recommendation_results (project_id);
create index recommendation_results_unit_idx on public.recommendation_results (unit_id);
create index recommendation_results_listing_idx on public.recommendation_results (listing_id);
