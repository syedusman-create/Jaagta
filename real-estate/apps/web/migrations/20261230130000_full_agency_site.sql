-- Jaagta Real Estate: a full website for each agency.
--
-- Adds the agent's profile, areas and questions, a page for each project and
-- home, floor plans, visit requests, and owners who want to sell or let.

alter table public.agency_sites
  add column agent_name text check (length(agent_name) <= 80),
  add column agent_since integer check (agent_since between 1950 and 2100),
  add column languages text check (length(languages) <= 120),
  add column office_address text check (length(office_address) <= 300),
  add column takes_owners boolean not null default true,
  -- A picture in the photo storage, like those of the homes
  add column portrait uuid;
grant insert (agent_name, agent_since, languages, office_address, takes_owners),
  update (agent_name, agent_since, languages, office_address, takes_owners, portrait) on public.agency_sites to authenticated;

alter table public.projects
  add column amenities text[] not null default '{}' check (cardinality(amenities) <= 40),
  -- One place on each line, with its distance: "Kadugodi metro: 1.2 km"
  add column nearby text[] not null default '{}' check (cardinality(nearby) <= 20);
alter table public.listings add column is_featured boolean not null default false;
alter table public.home_photos add column kind text not null default 'photo' check (kind in ('photo', 'plan'));
grant update (kind) on public.home_photos to authenticated;

create table public.site_areas (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.crm_current_tenant_id() references public.tenants(id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 60),
  about text not null default '' check (length(about) <= 1500),
  created_at timestamptz not null default now()
);
create unique index site_areas_name_idx on public.site_areas (tenant_id, lower(name));
create table public.site_questions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.crm_current_tenant_id() references public.tenants(id) on delete cascade,
  question text not null check (length(trim(question)) between 3 and 160),
  answer text not null check (length(trim(answer)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index site_questions_tenant_idx on public.site_questions (tenant_id, created_at);

-- An owner who wants to sell or let. Not a buyer, so not a lead.
create table public.owner_enquiries (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  assigned_to text,
  name text not null,
  phone text not null,
  wants text not null check (wants in ('sell', 'let')),
  property text not null default '',
  area text not null default '',
  message text,
  status text not null default 'new' check (status in ('new', 'talking', 'listed', 'closed')),
  notes text check (length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (assigned_to, tenant_id) references public.users(id, tenant_id) on delete set null (assigned_to)
);
create index owner_enquiries_tenant_idx on public.owner_enquiries (tenant_id, created_at desc);
create index owner_enquiries_assigned_idx on public.owner_enquiries (assigned_to);
create trigger touch_updated_at before update on public.owner_enquiries for each row execute function private.touch_updated_at();

alter table public.site_areas enable row level security;
alter table public.site_questions enable row level security;
alter table public.owner_enquiries enable row level security;
revoke all on public.site_areas, public.site_questions, public.owner_enquiries from anon, authenticated;
do $$ declare t text; begin
  foreach t in array array['site_areas', 'site_questions'] loop
    execute format('create policy %1$s_select on public.%1$s for select to authenticated using (tenant_id = (select public.crm_current_tenant_id()))', t);
    execute format('create policy %1$s_insert on public.%1$s for insert to authenticated with check (tenant_id = (select public.crm_current_tenant_id()) and (select public.crm_can_manage_tenant()))', t);
    execute format('create policy %1$s_update on public.%1$s for update to authenticated using (tenant_id = (select public.crm_current_tenant_id()) and (select public.crm_can_manage_tenant())) with check (tenant_id = (select public.crm_current_tenant_id()))', t);
    execute format('create policy %1$s_delete on public.%1$s for delete to authenticated using (tenant_id = (select public.crm_current_tenant_id()) and (select public.crm_can_manage_tenant()))', t);
  end loop;
end $$;
grant select, delete, insert (name, about), update (name, about) on public.site_areas to authenticated;
grant select, delete, insert (question, answer), update (question, answer) on public.site_questions to authenticated;
create policy owner_enquiries_select on public.owner_enquiries for select to authenticated
  using (tenant_id = (select public.crm_current_tenant_id()) and (assigned_to = (select auth.uid()) or (select public.crm_can_manage_tenant())));
create policy owner_enquiries_update on public.owner_enquiries for update to authenticated
  using (tenant_id = (select public.crm_current_tenant_id()) and (assigned_to = (select auth.uid()) or (select public.crm_can_manage_tenant())))
  with check (tenant_id = (select public.crm_current_tenant_id()));
grant select, update (status, notes) on public.owner_enquiries to authenticated;

-- What a visitor sees ------------------------------------------------------

create or replace function public.agency_site(p_slug text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', t.name, 'slug', s.slug, 'headline', s.headline, 'about', s.about, 'areas', s.areas,
    'phone', s.phone, 'whatsapp', s.whatsapp, 'email', s.email, 'rera_number', s.rera_number,
    'agent_name', s.agent_name, 'agent_since', s.agent_since, 'languages', s.languages, 'office_address', s.office_address,
    'takes_owners', s.takes_owners, 'portrait', s.portrait,
    'area_guides', coalesce((select jsonb_agg(jsonb_build_object('name', g.name, 'about', g.about) order by g.created_at, g.id) from public.site_areas g where g.tenant_id = s.tenant_id), '[]'),
    'questions', coalesce((select jsonb_agg(jsonb_build_object('question', q.question, 'answer', q.answer) order by q.created_at, q.id) from public.site_questions q where q.tenant_id = s.tenant_id), '[]'),
    -- Only projects with a home on the website
    'projects', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'slug', p.slug, 'name', p.name, 'developer', d.name, 'property_type', p.property_type, 'status', p.status,
        'locality', a.name, 'city', p.city, 'latitude', p.latitude, 'longitude', p.longitude,
        'towers', p.total_towers, 'floors', p.total_floors, 'units', p.total_units, 'land_area', p.land_area_sqft,
        'possession_date', p.possession_date, 'rera_number', p.rera_number, 'description', p.description, 'highlights', p.highlights,
        'amenities', p.amenities, 'nearby', p.nearby) order by p.name, p.id)
      from public.projects p left join public.developers d on d.id = p.developer_id left join public.locations a on a.id = p.location_id
      where p.tenant_id = s.tenant_id and exists (select 1 from private.site_listings(s.tenant_id) l join public.units u on u.id = l.unit_id where u.project_id = p.id)), '[]'),
    'homes', coalesce((
      select jsonb_agg(h.home order by h.is_featured desc, h.created_at desc) from (
        select l.is_featured, l.created_at, jsonb_build_object(
          'id', l.id, 'featured', l.is_featured, 'listed_at', l.created_at, 'project_id', p.id,
          'project', p.name, 'property_type', p.property_type, 'locality', a.name, 'city', p.city,
          'project_status', p.status, 'possession_date', p.possession_date, 'rera_number', p.rera_number,
          'listing_type', l.listing_type, 'price', l.asking_price, 'rent', l.rent_amount, 'deposit', l.deposit_amount,
          'maintenance', l.maintenance_amount, 'available_from', l.available_from, 'furnishing', l.furnishing, 'description', l.description,
          'bedrooms', u.bedrooms, 'bathrooms', u.bathrooms, 'floor', u.floor_number, 'facing', u.facing, 'parking', u.parking_count,
          'carpet_area', u.carpet_area_sqft, 'builtup_area', u.builtup_area_sqft, 'super_builtup_area', u.super_builtup_area_sqft, 'balcony_area', u.balcony_area_sqft,
          'photos', (select coalesce(jsonb_agg(h.id order by h.position, h.created_at), '[]') from public.home_photos h where h.unit_id = u.id and h.kind = 'photo'),
          'plans', (select coalesce(jsonb_agg(h.id order by h.position, h.created_at), '[]') from public.home_photos h where h.unit_id = u.id and h.kind = 'plan')) as home
        from private.site_listings(s.tenant_id) l
        join public.units u on u.id = l.unit_id
        join public.projects p on p.id = u.project_id
        left join public.locations a on a.id = p.location_id
        order by l.is_featured desc, l.created_at desc limit 200) h), '[]'))
  from public.agency_sites s join public.tenants t on t.id = s.tenant_id
  where s.slug = lower(p_slug) and s.is_published and t.is_active
$$;

-- Asking to visit ----------------------------------------------------------

-- The day and part of the day a buyer would like. The agent still confirms it,
-- so this becomes the first line of the message and not a booked visit.
create function public.request_visit(p_slug text, p_name text, p_phone text, p_listing_id uuid, p_day date, p_part text, p_message text default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if p_day is null or p_day < v_today or p_day > v_today + 60 then raise exception 'Choose a day in the next 60 days.'; end if;
  if p_part is null or p_part not in ('morning', 'afternoon', 'evening') then raise exception 'Choose a time of day.'; end if;
  if length(p_message) > 800 then raise exception 'Please keep your message under 800 characters.'; end if;
  perform public.send_enquiry(p_slug, p_name, p_phone,
    concat_ws(E'\n', 'Would like to visit on ' || to_char(p_day, 'Dy, FMDD Mon') || ', in the ' || p_part || '.', nullif(trim(p_message), '')), p_listing_id);
end $$;

-- Owners -------------------------------------------------------------------

alter table private.enquiry_alerts alter column lead_id drop not null,
  add column owner_id uuid references public.owner_enquiries(id) on delete cascade,
  add check ((lead_id is null) <> (owner_id is null));
create index enquiry_alerts_owner_idx on private.enquiry_alerts (owner_id);

create function public.send_owner_enquiry(p_slug text, p_name text, p_phone text, p_wants text, p_property text, p_area text, p_message text default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_tenant uuid; v_owner text; v_id uuid;
  v_name text := trim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g');
  v_property text := trim(coalesce(p_property, '')); v_area text := trim(coalesce(p_area, ''));
  v_message text := nullif(trim(p_message), '');
  v_recent integer; v_same integer;
begin
  select s.tenant_id into v_tenant from public.agency_sites s join public.tenants t on t.id = s.tenant_id
  where s.slug = lower(p_slug) and s.is_published and s.takes_owners and t.is_active;
  if v_tenant is null then raise exception 'This page is not available.'; end if;
  if length(v_name) not between 2 and 80 then raise exception 'Please enter your name.'; end if;
  if v_phone !~ '^\+?[0-9]{10,15}$' then raise exception 'Please enter a phone number with at least 10 digits.'; end if;
  if p_wants is null or p_wants not in ('sell', 'let') then raise exception 'Choose whether you want to sell or let.'; end if;
  if length(v_property) > 200 or length(v_area) > 100 then raise exception 'Please shorten the details of the home.'; end if;
  if length(v_message) > 1000 then raise exception 'Please keep your message under 1,000 characters.'; end if;

  perform pg_advisory_xact_lock(hashtextextended('enquiry' || v_tenant::text, 0));
  select count(*), count(*) filter (where right(o.phone, 10) = right(v_phone, 10)) into v_recent, v_same
  from public.owner_enquiries o where o.tenant_id = v_tenant and o.created_at > now() - interval '1 hour';
  if v_recent >= 30 or v_same >= 3 then raise exception 'Too many requests just now. Please call instead.'; end if;

  select u.id into v_owner from public.users u where u.tenant_id = v_tenant and u.is_active and u.role = 'admin' order by u.created_at limit 1;
  insert into public.owner_enquiries (tenant_id, assigned_to, name, phone, wants, property, area, message)
  values (v_tenant, v_owner, v_name, v_phone, p_wants, v_property, v_area, v_message) returning id into v_id;
  insert into public.tasks (tenant_id, assigned_to, task_type, title, description, priority, scheduled_at)
  values (v_tenant, v_owner, 'callback', left('Call ' || v_name || ', who wants to ' || p_wants || ' a home', 200),
    concat_ws(E'\n', 'Phone: ' || v_phone, nullif(concat_ws(', ', nullif(v_property, ''), nullif(v_area, '')), ''), v_message), 'high', now());
  insert into private.enquiry_alerts (tenant_id, owner_id, buyer, home) values (v_tenant, v_id, v_name, nullif(concat_ws(', ', nullif(v_property, ''), nullif(v_area, '')), ''));
end $$;

drop function public.take_enquiry_alerts(text);
create function public.take_enquiry_alerts(p_key text)
returns table (lead_id uuid, owner_wants text, buyer text, home text, endpoint text, p256dh text, auth text)
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_alert_key(p_key) then raise exception 'Wrong key.'; end if;
  return query
  with taken as (
    delete from private.enquiry_alerts a where a.id in (select w.id from private.enquiry_alerts w order by w.created_at limit 20 for update skip locked)
    returning a.*
  )
  select t.lead_id, o.wants, t.buyer, t.home, d.endpoint, d.p256dh, d.auth
  from taken t left join public.leads l on l.id = t.lead_id left join public.owner_enquiries o on o.id = t.owner_id
  join public.users u on u.tenant_id = t.tenant_id and u.is_active
    and (u.id = coalesce(l.assigned_user_id, o.assigned_to) or (u.role in ('admin', 'manager')
      and not exists (select 1 from public.users x where x.id = coalesce(l.assigned_user_id, o.assigned_to) and x.is_active)))
  join public.alert_devices d on d.user_id = u.id and d.tenant_id = t.tenant_id
  -- An old alert would only confuse; the enquiry is in the inbox
  where t.created_at > now() - interval '1 hour';
end $$;

-- Pictures whose home or agency is gone -------------------------------------

-- The files are outside the database, so their ids wait here until the server
-- has deleted them. No link to the agency, because it may be gone as well.
create table private.photo_trash (id uuid primary key, tenant_id uuid not null, created_at timestamptz not null default now());

create function private.photo_gone() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'home_photos' then
    insert into private.photo_trash (id, tenant_id) values (old.id, old.tenant_id) on conflict do nothing;
  elsif old.portrait is not null and (tg_op = 'DELETE' or new.portrait is distinct from old.portrait) then
    insert into private.photo_trash (id, tenant_id) values (old.portrait, old.tenant_id) on conflict do nothing;
  end if;
  return null;
end $$;
create trigger photo_gone after delete on public.home_photos for each row execute function private.photo_gone();
create trigger portrait_gone after delete or update of portrait on public.agency_sites for each row execute function private.photo_gone();

-- A manager's own agency, and agencies that no longer exist
create function public.photo_trash() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select x.id from private.photo_trash x
  where public.crm_can_manage_tenant() and (x.tenant_id = public.crm_current_tenant_id() or not exists (select 1 from public.tenants t where t.id = x.tenant_id))
  order by x.created_at limit 50
$$;
create function public.empty_photo_trash(p_ids text) returns void
language sql security definer set search_path = '' as $$
  delete from private.photo_trash x where x.id in (select unnest(string_to_array(p_ids, ','))::uuid) and public.crm_can_manage_tenant()
    and (x.tenant_id = public.crm_current_tenant_id() or not exists (select 1 from public.tenants t where t.id = x.tenant_id))
$$;

-- The area and the builder of a project, by name. Finds each, or adds it.
create function public.set_project_names(p_project uuid, p_area text, p_developer text) returns void
language plpgsql set search_path = '' as $$
declare
  v_area text := nullif(trim(regexp_replace(coalesce(p_area, ''), '\s+', ' ', 'g')), ''); v_developer text := nullif(trim(regexp_replace(coalesce(p_developer, ''), '\s+', ' ', 'g')), '');
  v_city text; v_area_id uuid; v_developer_id uuid;
begin
  select p.city into v_city from public.projects p where p.id = p_project;
  if not found then raise exception 'Project not found.'; end if;
  if length(v_area) > 80 or length(v_developer) > 120 then raise exception 'Please shorten the name of the area or the builder.'; end if;
  if v_area is not null then
    select a.id into v_area_id from public.locations a where lower(a.name) = lower(v_area) order by a.created_at limit 1;
    if v_area_id is null then
      insert into public.locations (name, slug, location_type, city)
      values (v_area, trim(both '-' from regexp_replace(lower(v_area), '[^a-z0-9]+', '-', 'g')), 'locality', v_city) returning id into v_area_id;
    end if;
  end if;
  if v_developer is not null then
    select d.id into v_developer_id from public.developers d where lower(d.name) = lower(v_developer) order by d.created_at limit 1;
    if v_developer_id is null then
      insert into public.developers (name, slug)
      values (v_developer, trim(both '-' from regexp_replace(lower(v_developer), '[^a-z0-9]+', '-', 'g')) || '-' || left(gen_random_uuid()::text, 4)) returning id into v_developer_id;
    end if;
  end if;
  update public.projects p set location_id = v_area_id, developer_id = v_developer_id
  where p.id = p_project and (p.location_id, p.developer_id) is distinct from (v_area_id, v_developer_id);
end $$;

revoke execute on function private.photo_gone(), public.request_visit(text, text, text, uuid, date, text, text), public.send_owner_enquiry(text, text, text, text, text, text, text),
  public.take_enquiry_alerts(text), public.photo_trash(), public.empty_photo_trash(text), public.set_project_names(uuid, text, text) from public, anon, authenticated;
grant execute on function public.request_visit(text, text, text, uuid, date, text, text), public.send_owner_enquiry(text, text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.take_enquiry_alerts(text) to anon;
grant execute on function public.photo_trash(), public.empty_photo_trash(text), public.set_project_names(uuid, text, text) to authenticated;

-- Matching ------------------------------------------------------------------

-- As before, but homes on offer only to rent are left out for buyers.
create or replace function public.run_property_recommendations(p_lead_id uuid, p_limit integer default 20) returns uuid
language plpgsql set search_path = '' as $$
declare r public.requirements%rowtype; v_run uuid;
begin
  if not exists (select 1 from public.leads where id = p_lead_id) then raise exception 'Lead not found.'; end if;
  select q.* into r from public.requirements q where q.lead_id = p_lead_id and q.is_active order by q.created_at desc limit 1;
  if not found then raise exception 'Save what the buyer is looking for first.'; end if;

  insert into public.recommendation_runs (tenant_id, lead_id, requirement_id, algorithm_version, query_snapshot)
  values (r.tenant_id, p_lead_id, r.id, 'rules-v4', to_jsonb(r)) returning id into v_run;

  with wanted as (
    select l.id, l.parent_location_id, l.latitude, l.longitude, coalesce(rl.max_distance_km, 10) as max_km
    from public.requirement_locations rl join public.locations l on l.id = rl.location_id where rl.requirement_id = r.id
  ), candidates as (
    select p.id as project_id, u.id as unit_id, l.id as listing_id, p.name as project_name, u.unit_number, u.floor_number, u.facing,
      p.location_id, p.latitude, p.longitude, p.possession_date, p.status as project_status,
      coalesce(case when r.requirement_type in ('rent','lease') then l.rent_amount else l.asking_price end, u.asking_price, c.price_min, p.price_min) as price,
      coalesce(u.bedrooms, c.bedrooms) as bedrooms, coalesce(u.bathrooms, c.bathrooms) as bathrooms,
      coalesce(u.super_builtup_area_sqft, u.builtup_area_sqft, u.carpet_area_sqft, c.super_builtup_area_max, c.builtup_area_max, c.carpet_area_max) as area,
      u.parking_count, l.furnishing
    from public.projects p
    left join public.units u on u.project_id = p.id
    left join public.project_configurations c on c.project_id = p.id and (u.id is null or c.id = u.configuration_id)
    left join lateral (
      select x.* from public.listings x where x.unit_id = u.id and x.status = 'active'
        and case r.requirement_type when 'buy' then x.listing_type in ('primary_sale','resale') when 'resale' then x.listing_type = 'resale' else x.listing_type in ('rent','lease') end
      order by x.created_at desc limit 1
    ) l on true
    where p.tenant_id = r.tenant_id and p.status not in ('inactive','sold_out')
      and case when r.requirement_type = 'buy' then p.property_category in ('primary_sale','resale') else l.id is not null end
      and (u.id is not null or c.id is not null) and (u.id is null or u.status in ('available','reserved'))
      -- A home that is only to let is no match for someone who buys
      and (u.id is null or l.id is not null or not exists (select 1 from public.listings o where o.unit_id = u.id and o.status = 'active'))
  ), scored as (
    select c.*,
      case when c.price is null or (r.budget_min is null and r.budget_max is null) then 60
        when c.price between coalesce(r.budget_min, c.price) and coalesce(r.budget_max, c.price) then 100
        when c.price > r.budget_max and c.price <= r.budget_max * 1.1 then 75
        when c.price < r.budget_min and c.price >= r.budget_min * 0.9 then 75 else 20 end as s_budget,
      case when c.bedrooms is null or coalesce(r.bedrooms_min, r.bedrooms_max) is null then 60
        when c.bedrooms between coalesce(r.bedrooms_min, 0) and coalesce(r.bedrooms_max, r.bedrooms_min) then 100
        when abs(c.bedrooms - coalesce(r.bedrooms_min, r.bedrooms_max)) <= 1 then 60 else 0 end as s_bed,
      case when c.bathrooms is null or r.bathrooms_min is null then 60 when c.bathrooms >= r.bathrooms_min then 100 else 30 end as s_bath,
      case when c.area is null or (r.area_min_sqft is null and r.area_max_sqft is null) then 60
        when c.area between coalesce(r.area_min_sqft, c.area) and coalesce(r.area_max_sqft, c.area) then 100
        when c.area between coalesce(r.area_min_sqft * 0.9, c.area) and coalesce(r.area_max_sqft * 1.1, c.area) then 75 else 20 end as s_size,
      case when not exists (select 1 from wanted) then 60
        when exists (select 1 from wanted w where w.id = c.location_id) then 100
        when exists (select 1 from wanted w join public.locations pl on pl.id = c.location_id where w.parent_location_id = c.location_id or pl.parent_location_id = w.id) then 90
        when exists (select 1 from wanted w where private.distance_km(c.latitude, c.longitude, w.latitude, w.longitude) <= w.max_km) then 80 else 30 end as s_loc,
      case when c.unit_id is not null or c.project_status in ('launched','under_construction','ready_to_move','completed') then 100 else 60 end as s_avail,
      case when r.possession_before is null or c.possession_date is null then 70 when c.possession_date <= r.possession_before then 100 else 10 end as s_poss,
      case when r.furnishing is null or c.furnishing is null then 60 when r.furnishing = c.furnishing then 100 else 40 end as s_furn,
      case when r.preferred_facing is null or c.facing is null then 60 when lower(r.preferred_facing) = lower(c.facing) then 100 else 40 end as s_face,
      case when c.floor_number is null or (r.preferred_floor_min is null and r.preferred_floor_max is null) then 60
        when c.floor_number between coalesce(r.preferred_floor_min, c.floor_number) and coalesce(r.preferred_floor_max, c.floor_number) then 100 else 40 end as s_floor,
      case when r.parking_required is null then 60 when coalesce(c.parking_count, 0) >= r.parking_required then 100 else 25 end as s_park
    from candidates c
  ), totals as (
    select s.*, round(s_budget * 0.24 + s_loc * 0.22 + s_bed * 0.15 + s_bath * 0.05 + s_size * 0.09 + s_avail * 0.10 + s_poss * 0.05 + s_park * 0.05
      + (s_furn + s_face + s_floor) / 3.0 * 0.05, 2) as total from scored s
  ), top as (
    select t.*, row_number() over (order by total desc, project_name, unit_number nulls last) as rn from totals t
  )
  insert into public.recommendation_results (tenant_id, recommendation_run_id, project_id, unit_id, listing_id, rank, total_score,
    budget_score, location_score, configuration_score, size_score, availability_score, preference_score, reasons)
  select r.tenant_id, v_run, project_id, unit_id, listing_id, rn, total, s_budget, s_loc, s_bed, s_size, s_avail, (s_furn + s_face + s_floor + s_park) / 4.0,
    jsonb_build_object('summary', to_jsonb(array_remove(array[
        case s_budget when 100 then 'Within budget' when 75 then 'Close to budget' when 20 then 'Outside budget' end,
        case s_loc when 100 then 'Preferred location' when 90 then 'Same area' when 80 then 'Near preferred location' when 30 then 'Different location' end,
        case s_bed when 100 then 'Right number of bedrooms' when 0 then 'Different number of bedrooms' end,
        case s_size when 100 then 'Right size' when 20 then 'Different size' end,
        case s_poss when 100 then 'Ready in time' when 10 then 'Ready later than wanted' end,
        case s_park when 100 then 'Enough parking' when 25 then 'Not enough parking' end], null)),
      'price', price, 'bedrooms', bedrooms, 'bathrooms', bathrooms, 'area_sqft', area)
  from top where rn <= least(greatest(coalesce(p_limit, 20), 1), 100);

  update public.recommendation_runs set candidate_count = (select count(*) from public.recommendation_results where recommendation_run_id = v_run) where id = v_run;
  return v_run;
end $$;
