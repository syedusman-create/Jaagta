-- Jaagta Real Estate: triggers, functions and reports.

-- Triggers -----------------------------------------------------------------

create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

do $$
declare t text;
begin
  for t in select table_name from information_schema.columns where table_schema = 'public' and column_name = 'updated_at' loop
    execute format('create trigger touch_updated_at before update on public.%I for each row execute function private.touch_updated_at()', t);
  end loop;
end $$;

-- Only an admin can make or change an admin, and a tenant keeps one.
create function private.guard_user_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;
  if (old.role = 'admin' or new.role = 'admin')
     and (old.role is distinct from new.role or old.is_active is distinct from new.is_active)
     and public.crm_current_user_role() is distinct from 'admin' then
    raise exception 'Only an admin can change an admin.';
  end if;
  if old.role = 'admin' and old.is_active and (new.role <> 'admin' or not new.is_active) then
    -- One change at a time per tenant, so two admins can't remove each other at once
    perform 1 from public.tenants t where t.id = old.tenant_id for update;
    if not exists (select 1 from public.users u where u.tenant_id = old.tenant_id and u.id <> old.id and u.role = 'admin' and u.is_active) then
      raise exception 'Your agency needs at least one active admin.';
    end if;
  end if;
  return new;
end $$;
create trigger guard_user_change before update on public.users for each row execute function private.guard_user_change();

create function private.lead_defaults() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.pipeline_id is null then
    select p.id into new.pipeline_id from public.pipelines p where p.tenant_id = new.tenant_id and p.is_default;
  end if;
  return new;
end $$;
create trigger lead_defaults before insert on public.leads for each row execute function private.lead_defaults();

create function private.lead_history() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_actor text := (select u.id from public.users u where u.id = auth.uid() and u.tenant_id = new.tenant_id);
  v_reason text := nullif(current_setting('jaagta.reason', true), '');
begin
  if tg_op = 'INSERT' then
    if new.assigned_user_id is not null then
      insert into public.lead_assignments (tenant_id, lead_id, assigned_to, assigned_by, reason)
      values (new.tenant_id, new.id, new.assigned_user_id, v_actor, 'New lead');
    end if;
    return null;
  end if;
  if new.assigned_user_id is distinct from old.assigned_user_id then
    update public.lead_assignments set ended_at = now() where lead_id = new.id and ended_at is null;
    if new.assigned_user_id is not null then
      insert into public.lead_assignments (tenant_id, lead_id, assigned_to, assigned_by, reason)
      values (new.tenant_id, new.id, new.assigned_user_id, v_actor, coalesce(v_reason, 'Reassigned'));
    end if;
  end if;
  if new.status_id is distinct from old.status_id then
    insert into public.lead_status_history (tenant_id, lead_id, from_status_id, to_status_id, changed_by)
    values (new.tenant_id, new.id, old.status_id, new.status_id, v_actor);
  end if;
  return null;
end $$;
create trigger lead_history after insert or update of assigned_user_id, status_id on public.leads
  for each row execute function private.lead_history();

create function private.lead_contacted() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.lead_id is not null then
    update public.leads set first_contact_at = coalesce(first_contact_at, now()), last_contact_at = now()
    where id = new.lead_id and tenant_id = new.tenant_id;
  end if;
  return null;
end $$;
create trigger lead_contacted after insert on public.calls for each row execute function private.lead_contacted();
create trigger lead_contacted after insert on public.communication_shares for each row execute function private.lead_contacted();

-- When a buyer's notes are exactly the name of a known area, use it for matching.
create function private.link_requirement_location() returns trigger
language plpgsql set search_path = '' as $$
begin
  if nullif(trim(new.notes), '') is null then return null; end if;
  insert into public.requirement_locations (tenant_id, requirement_id, location_id, max_distance_km)
  select new.tenant_id, new.id, l.id, 10 from public.locations l
  where l.tenant_id = new.tenant_id
    and (lower(l.name) = lower(trim(new.notes)) or lower(trim(new.notes)) in (select lower(a) from unnest(l.aliases) a))
  order by (l.location_type in ('locality','sub_locality','micro_market','city')) desc
  limit 1
  on conflict do nothing;
  return null;
end $$;
create trigger link_requirement_location after insert or update of notes on public.requirements
  for each row execute function private.link_requirement_location();

-- Joining ------------------------------------------------------------------

create function public.create_agency(p_agency_name text, p_full_name text, p_phone text default null)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_user text := auth.uid();
  v_tenant uuid;
  v_code text;
  v_pipeline uuid;
begin
  if v_user is null then raise exception 'Please sign in first.'; end if;
  if nullif(trim(p_agency_name), '') is null or nullif(trim(p_full_name), '') is null then
    raise exception 'Enter your name and your agency''s name.';
  end if;
  if exists (select 1 from public.users where id = v_user) then raise exception 'You already belong to an agency.'; end if;

  v_code := coalesce(nullif(trim(both '-' from left(regexp_replace(lower(trim(p_agency_name)), '[^a-z0-9]+', '-', 'g'), 40)), ''), 'agency')
            || '-' || left(replace(gen_random_uuid()::text, '-', ''), 6);
  insert into public.tenants (tenant_code, name) values (v_code, trim(p_agency_name)) returning id into v_tenant;
  insert into public.users (id, tenant_id, tenant_code, full_name, email, phone, role)
  select v_user, v_tenant, v_code, trim(p_full_name), u.email, nullif(trim(p_phone), ''), 'admin' from auth."user" u where u.id = v_user;
  insert into public.pipelines (tenant_id, name, is_default) values (v_tenant, 'Sales', true) returning id into v_pipeline;
  insert into public.pipeline_stages (tenant_id, pipeline_id, name, stage_type, display_order, win_probability) values
    (v_tenant, v_pipeline, 'Qualified', 'qualification', 1, 10),
    (v_tenant, v_pipeline, 'Site visit', 'viewing', 2, 30),
    (v_tenant, v_pipeline, 'Offer made', 'offer_made', 3, 60),
    (v_tenant, v_pipeline, 'Booking', 'under_contract', 4, 85),
    (v_tenant, v_pipeline, 'Won', 'closed_won', 5, 100),
    (v_tenant, v_pipeline, 'Lost', 'closed_lost', 6, 0);
  return v_tenant;
end $$;

-- What an invite page may show to someone holding the link.
create function public.invite_details(p_code text)
returns table (agency_name text, full_name text, email text)
language sql stable security definer set search_path = '' as $$
  select t.name, i.full_name, i.email from public.team_invites i join public.tenants t on t.id = i.tenant_id
  where i.code = p_code and i.accepted_at is null and i.expires_at > now() and t.is_active
$$;

create function public.accept_invite(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_user text := auth.uid();
  v_invite public.team_invites%rowtype;
begin
  if v_user is null then raise exception 'Please sign in first.'; end if;
  if exists (select 1 from public.users where id = v_user) then raise exception 'You already belong to an agency.'; end if;
  select i.* into v_invite from public.team_invites i
  where i.code = p_code and i.accepted_at is null and i.expires_at > now() for update;
  if not found then raise exception 'This invite has expired or was already used. Ask for a new one.'; end if;
  insert into public.users (id, tenant_id, tenant_code, full_name, email, phone, role)
  select v_user, t.id, t.tenant_code, v_invite.full_name, u.email, v_invite.phone, v_invite.role
  from public.tenants t, auth."user" u where t.id = v_invite.tenant_id and t.is_active and u.id = v_user;
  if not found then raise exception 'This agency is not active.'; end if;
  update public.team_invites set accepted_by = v_user, accepted_at = now() where id = v_invite.id;
  return v_invite.tenant_id;
end $$;

-- Leads --------------------------------------------------------------------

-- Tells an agent that a buyer is already a contact of a colleague, without
-- saying whose. Looks only inside the caller's own tenant.
create function public.crm_contact_exists(p_phone text, p_email text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.person_phones where tenant_id = (select public.crm_current_tenant_id()) and normalized_phone = p_phone)
      or exists (select 1 from public.person_emails where tenant_id = (select public.crm_current_tenant_id()) and normalized_email = p_email)
$$;

create function public.reassign_lead(p_lead_id uuid, p_new_assigned_user_id text, p_reason text default null) returns uuid
language plpgsql set search_path = '' as $$
begin
  if not public.crm_can_manage_tenant() then raise exception 'Only managers can reassign leads.'; end if;
  if not exists (select 1 from public.users where id = p_new_assigned_user_id and tenant_id = public.crm_current_tenant_id() and is_active) then
    raise exception 'That agent is not an active member of your team.';
  end if;
  perform set_config('jaagta.reason', coalesce(p_reason, ''), true);
  update public.leads set assigned_user_id = p_new_assigned_user_id where id = p_lead_id;
  if not found then raise exception 'Lead not found.'; end if;
  return p_lead_id;
end $$;

create function public.ensure_lead_deal(p_lead_id uuid, p_deal_name text default null) returns uuid
language plpgsql set search_path = '' as $$
declare v_lead public.leads%rowtype; v_deal uuid;
begin
  select l.* into v_lead from public.leads l where l.id = p_lead_id;
  if not found then raise exception 'Lead not found.'; end if;
  select d.id into v_deal from public.deals d where d.lead_id = p_lead_id;
  if v_deal is not null then return v_deal; end if;
  insert into public.deals (tenant_id, workspace_id, lead_id, owner_user_id, pipeline_id, stage_id, deal_name)
  values (v_lead.tenant_id, v_lead.workspace_id, v_lead.id, coalesce(v_lead.assigned_user_id, auth.uid()), v_lead.pipeline_id,
    coalesce(v_lead.status_id, (select s.id from public.pipeline_stages s where s.pipeline_id = v_lead.pipeline_id order by s.display_order limit 1)),
    coalesce(nullif(trim(p_deal_name), ''), (select p.display_name from public.people p where p.id = v_lead.person_id), 'Opportunity'))
  returning id into v_deal;
  return v_deal;
end $$;

-- One enquiry in: finds or adds the buyer, keeps an open lead and its owner.
create function private.ingest_lead(p_row jsonb, p_workspace_id uuid) returns jsonb
language plpgsql set search_path = '' as $$
declare
  v_tenant uuid := public.crm_current_tenant_id();
  v_first text := nullif(trim(p_row->>'first_name'), '');
  v_last text := nullif(trim(p_row->>'last_name'), '');
  v_phone text := nullif(trim(p_row->>'phone'), '');
  v_phone_norm text := nullif(regexp_replace(coalesce(p_row->>'phone', ''), '[^0-9+]', '', 'g'), '');
  v_email text := lower(nullif(trim(p_row->>'email'), ''));
  v_source_name text := coalesce(nullif(trim(p_row->>'source_name'), ''), 'csv_import');
  v_person uuid; v_lead uuid; v_owner text; v_source uuid;
  v_known boolean; v_kept boolean := true;
begin
  if v_phone_norm is null and v_email is null then raise exception 'A phone number or an email is needed.'; end if;
  select e.person_id into v_person from public.person_emails e where e.tenant_id = v_tenant and e.normalized_email = v_email;
  if v_person is null then
    select f.person_id into v_person from public.person_phones f where f.tenant_id = v_tenant and f.normalized_phone = v_phone_norm;
  end if;
  v_known := v_person is not null;
  if not v_known then
    insert into public.people (tenant_id, workspace_id, first_name, last_name, display_name)
    values (v_tenant, p_workspace_id, v_first, v_last, coalesce(nullif(concat_ws(' ', v_first, v_last), ''), v_phone, v_email))
    returning id into v_person;
  end if;
  if v_phone_norm is not null then
    insert into public.person_phones (tenant_id, person_id, phone_number, normalized_phone, is_primary)
    values (v_tenant, v_person, v_phone, v_phone_norm, not exists (select 1 from public.person_phones x where x.person_id = v_person))
    on conflict do nothing;
  end if;
  if v_email is not null then
    insert into public.person_emails (tenant_id, person_id, email, normalized_email, is_primary)
    values (v_tenant, v_person, v_email, v_email, not exists (select 1 from public.person_emails x where x.person_id = v_person))
    on conflict do nothing;
  end if;
  select l.id, l.assigned_user_id into v_lead, v_owner from public.leads l where l.person_id = v_person and l.closed_at is null;
  if v_lead is null then
    v_kept := false;
    insert into public.leads (tenant_id, workspace_id, person_id, notes, metadata)
    values (v_tenant, p_workspace_id, v_person, nullif(trim(p_row->>'notes'), ''), jsonb_build_object('source', v_source_name))
    returning id into v_lead;
  end if;
  if not exists (select 1 from public.requirements r where r.lead_id = v_lead)
     and coalesce(p_row->>'budget_min', p_row->>'budget_max', p_row->>'bedrooms_min', p_row->>'bedrooms_max', p_row->>'preferred_location', '') <> '' then
    insert into public.requirements (tenant_id, lead_id, requirement_type, budget_min, budget_max, bedrooms_min, bedrooms_max, notes)
    values (v_tenant, v_lead, 'buy',
      nullif(trim(p_row->>'budget_min'), '')::numeric, nullif(trim(p_row->>'budget_max'), '')::numeric,
      nullif(trim(p_row->>'bedrooms_min'), '')::numeric, nullif(trim(p_row->>'bedrooms_max'), '')::numeric,
      nullif(trim(p_row->>'preferred_location'), ''));
  end if;
  insert into public.lead_sources (tenant_id, name, platform, source_type) values (v_tenant, v_source_name, v_source_name, 'import')
  on conflict (tenant_id, name) do nothing;
  select s.id into v_source from public.lead_sources s where s.tenant_id = v_tenant and s.name = v_source_name;
  insert into public.lead_source_records (tenant_id, lead_id, source_id, external_lead_id, external_campaign_id, external_ad_id, external_form_id, raw_payload)
  values (v_tenant, v_lead, v_source, nullif(trim(p_row->>'external_lead_id'), ''), nullif(trim(p_row->>'external_campaign_id'), ''),
    nullif(trim(p_row->>'external_ad_id'), ''), nullif(trim(p_row->>'external_form_id'), ''), p_row);
  return jsonb_build_object('lead_id', v_lead, 'person_id', v_person, 'assigned_user_id', v_owner, 'is_existing_person', v_known, 'owner_preserved', v_kept);
end $$;

create function public.bulk_ingest_leads(p_rows jsonb, p_workspace_id uuid default null) returns jsonb
language plpgsql set search_path = '' as $$
declare v_row jsonb; v_index integer := 0; v_results jsonb := '[]'; v_one jsonb;
begin
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then raise exception 'p_rows must be a JSON array'; end if;
  if jsonb_array_length(p_rows) > 5000 then raise exception 'Maximum 5000 leads per batch'; end if;
  if not public.crm_can_manage_tenant() then raise exception 'Only managers can import leads.'; end if;
  for v_row in select value from jsonb_array_elements(p_rows) loop
    v_index := v_index + 1;
    begin
      v_one := private.ingest_lead(v_row, p_workspace_id);
      v_results := v_results || jsonb_build_array(v_one || jsonb_build_object('row', v_index, 'ok', true));
    exception when others then
      v_results := v_results || jsonb_build_array(jsonb_build_object('row', v_index, 'ok', false, 'error', sqlerrm));
    end;
  end loop;
  return v_results;
end $$;

-- Matching -----------------------------------------------------------------

create function private.distance_km(lat1 double precision, lon1 double precision, lat2 double precision, lon2 double precision)
returns double precision language sql immutable set search_path = '' as $$
  select 12742 * asin(sqrt(least(1, power(sin(radians(lat2 - lat1) / 2), 2)
    + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lon2 - lon1) / 2), 2))))
$$;

create function public.run_property_recommendations(p_lead_id uuid, p_limit integer default 20) returns uuid
language plpgsql set search_path = '' as $$
declare r public.requirements%rowtype; v_run uuid;
begin
  if not exists (select 1 from public.leads where id = p_lead_id) then raise exception 'Lead not found.'; end if;
  select q.* into r from public.requirements q where q.lead_id = p_lead_id and q.is_active order by q.created_at desc limit 1;
  if not found then raise exception 'Save what the buyer is looking for first.'; end if;

  insert into public.recommendation_runs (tenant_id, lead_id, requirement_id, algorithm_version, query_snapshot)
  values (r.tenant_id, p_lead_id, r.id, 'rules-v3', to_jsonb(r)) returning id into v_run;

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

create function public.get_property_recommendations(p_lead_id uuid, p_limit integer default 20)
returns table (recommendation_run_id uuid, rank integer, total_score numeric, project_id uuid, project_name text, developer_name text, location_name text,
  unit_id uuid, unit_number text, listing_id uuid, price numeric, bedrooms numeric, bathrooms numeric, area_sqft numeric, facing text, floor_number integer, reasons jsonb)
language sql stable set search_path = '' as $$
  select x.recommendation_run_id, x.rank, x.total_score, p.id, p.name, d.name, coalesce(l.name, p.city),
    u.id, u.unit_number, x.listing_id, (x.reasons->>'price')::numeric, (x.reasons->>'bedrooms')::numeric, (x.reasons->>'bathrooms')::numeric,
    (x.reasons->>'area_sqft')::numeric, u.facing, u.floor_number, x.reasons
  from public.recommendation_results x
  join public.projects p on p.id = x.project_id
  left join public.developers d on d.id = p.developer_id
  left join public.locations l on l.id = p.location_id
  left join public.units u on u.id = x.unit_id
  where x.recommendation_run_id = (select r.id from public.recommendation_runs r where r.lead_id = p_lead_id order by r.created_at desc limit 1)
  order by x.rank limit least(greatest(coalesce(p_limit, 20), 1), 100)
$$;

-- Screens and reports. security_invoker: each person sees only what the
-- policies on the tables allow.

create view public.lead_dashboard with (security_invoker = true) as
select l.id as lead_id, l.tenant_id, l.workspace_id, l.person_id, p.display_name as person_name,
  (select f.phone_number from public.person_phones f where f.person_id = p.id order by f.is_primary desc, f.created_at limit 1) as phone,
  (select e.email from public.person_emails e where e.person_id = p.id order by e.is_primary desc, e.created_at limit 1) as email,
  l.assigned_user_id, u.full_name as assigned_user_name, l.priority, l.temperature, l.lead_score,
  pl.name as pipeline_name, s.name as stage_name, l.first_contact_at, l.last_contact_at, l.next_followup_at,
  (select min(coalesce(t.due_at, t.scheduled_at)) from public.tasks t where t.lead_id = l.id and t.status in ('pending','in_progress')) as next_task_due_at,
  (select count(*) from public.calls c where c.lead_id = l.id) as call_count,
  l.closed_at, l.created_at, l.updated_at
from public.leads l join public.people p on p.id = l.person_id
left join public.users u on u.id = l.assigned_user_id
left join public.pipelines pl on pl.id = l.pipeline_id
left join public.pipeline_stages s on s.id = l.status_id;

create view public.deal_pipeline with (security_invoker = true) as
select d.id as deal_id, d.tenant_id, d.workspace_id, d.lead_id, d.deal_name, d.deal_value, d.status, d.probability, d.expected_close_date,
  d.lost_reason, d.notes, d.closed_at, d.created_at, d.updated_at, d.owner_user_id, o.full_name as owner_name, l.assigned_user_id,
  p.display_name as person_name, d.pipeline_id, pl.name as pipeline_name, d.stage_id, s.name as stage_name, s.stage_type, s.display_order,
  s.win_probability as stage_probability
from public.deals d
left join public.leads l on l.id = d.lead_id left join public.people p on p.id = l.person_id
left join public.users o on o.id = d.owner_user_id
left join public.pipelines pl on pl.id = d.pipeline_id left join public.pipeline_stages s on s.id = d.stage_id;

create view public.lead_activity_timeline with (security_invoker = true) as
select c.lead_id, c.id as activity_id, 'call'::text as activity_type, c.started_at as occurred_at,
  case when c.direction = 'outbound' then 'Outbound call' else 'Inbound call' end as title,
  concat_ws(' · ', replace(c.outcome::text, '_', ' '), nullif(c.disposition, ''), nullif(c.sub_disposition, ''), nullif(c.notes, '')) as detail, u.full_name as actor_name
from public.calls c left join public.users u on u.id = c.agent_id
union all
select t.lead_id, t.id, 'task', coalesce(t.completed_at, t.due_at, t.scheduled_at), t.title,
  concat_ws(' · ', replace(t.task_type::text, '_', ' '), replace(t.status::text, '_', ' '), nullif(t.description, '')), u.full_name
from public.tasks t left join public.users u on u.id = t.assigned_to where t.lead_id is not null
union all
select s.lead_id, s.id, 'property_share', s.created_at, 'Property share', concat_ws(' · ', s.channel, left(s.message_body, 180)), u.full_name
from public.communication_shares s left join public.users u on u.id = s.agent_id where s.lead_id is not null
union all
select i.lead_id, i.id, 'property_interaction', i.created_at, initcap(replace(i.interaction_type::text, '_', ' ')), concat_ws(' · ', i.source, nullif(i.notes, '')), u.full_name
from public.property_interactions i left join public.users u on u.id = i.agent_id where i.lead_id is not null
union all
select h.lead_id, h.id, 'status_change', h.created_at, 'Lead status changed', concat_ws(' → ', coalesce(a.name, 'New'), coalesce(b.name, 'New')), u.full_name
from public.lead_status_history h left join public.pipeline_stages a on a.id = h.from_status_id
left join public.pipeline_stages b on b.id = h.to_status_id left join public.users u on u.id = h.changed_by
union all
select a.lead_id, a.id, 'assignment_change', a.started_at, 'Lead assigned', concat_ws(' · ', 'Assigned to ' || t.full_name, nullif(a.reason, '')), b.full_name
from public.lead_assignments a left join public.users t on t.id = a.assigned_to left join public.users b on b.id = a.assigned_by;

create view public.tenant_dashboard_metrics with (security_invoker = true) as
select t.id as tenant_id, t.tenant_code, t.name as tenant_name,
  (select count(*) from public.leads) as total_leads,
  (select count(*) from public.leads where closed_at is null) as open_leads,
  (select count(*) from public.leads where closed_at is null and temperature = 'hot') as hot_leads,
  (select count(*) from public.calls where started_at > now() - interval '24 hours') as calls_last_24h,
  (select count(*) from public.tasks where status in ('pending','in_progress') and coalesce(due_at, scheduled_at) < now()) as overdue_tasks,
  (select count(*) from public.tasks where status in ('pending','in_progress') and coalesce(due_at, scheduled_at) between now() and now() + interval '24 hours') as tasks_next_24h,
  (select count(*) from public.projects where status not in ('inactive','sold_out')) as active_projects,
  (select count(*) from public.units where status = 'available') as available_units,
  (select count(*) from public.listings where status = 'active') as active_listings
from public.tenants t;

create view public.agent_sales_performance with (security_invoker = true) as
select u.id as agent_id, u.full_name as agent_name, u.tenant_id,
  coalesce(l.leads, 0) as leads, coalesce(l.contacted, 0) as contacted_leads, coalesce(l.hot, 0) as hot_leads, coalesce(l.staged, 0) as staged_leads,
  coalesce(d.total, 0) as opportunities, coalesce(d.won, 0) as won_opportunities, coalesce(d.lost, 0) as lost_opportunities,
  coalesce(d.open_value, 0) as pipeline_value, coalesce(d.weighted, 0) as weighted_pipeline_value, coalesce(d.won_value, 0) as won_value
from public.users u
left join (select assigned_user_id, count(*) as leads, count(first_contact_at) as contacted, count(*) filter (where temperature = 'hot') as hot, count(status_id) as staged
  from public.leads group by 1) l on l.assigned_user_id = u.id
left join (select x.owner_user_id, count(*) as total, count(*) filter (where x.status = 'won') as won, count(*) filter (where x.status = 'lost') as lost,
    sum(x.deal_value) filter (where x.status = 'open') as open_value,
    sum(x.deal_value * coalesce(x.probability, s.win_probability, 0) / 100) filter (where x.status = 'open') as weighted,
    sum(x.deal_value) filter (where x.status = 'won') as won_value
  from public.deals x left join public.pipeline_stages s on s.id = x.stage_id group by 1) d on d.owner_user_id = u.id;

create view public.sales_funnel_performance with (security_invoker = true) as
select s.tenant_id, s.id as stage_id, s.name as stage_name, s.stage_type, s.display_order, s.win_probability,
  count(d.id) as opportunities, coalesce(sum(d.deal_value), 0) as value,
  coalesce(sum(d.deal_value * coalesce(d.probability, s.win_probability, 0) / 100), 0) as weighted_value
from public.pipeline_stages s left join public.deals d on d.stage_id = s.id group by s.id;

create view public.source_sales_performance with (security_invoker = true) as
select s.tenant_id, s.name as source_name, s.platform,
  count(l.id) as leads, count(l.id) filter (where l.temperature = 'hot') as hot_leads, count(l.status_id) as staged_leads,
  count(d.id) as opportunities, count(d.id) filter (where d.status = 'won') as won_opportunities,
  coalesce(sum(d.deal_value) filter (where d.status = 'won'), 0) as won_value
from public.lead_sources s
left join (select distinct source_id, lead_id from public.lead_source_records) r on r.source_id = s.id
left join public.leads l on l.id = r.lead_id left join public.deals d on d.lead_id = l.id
group by s.id;

-- Grants. Nothing is open to signed-out visitors except reading an invite by its code.
do $$
declare v text;
begin
  foreach v in array array['lead_dashboard','deal_pipeline','lead_activity_timeline','tenant_dashboard_metrics','agent_sales_performance','sales_funnel_performance','source_sales_performance'] loop
    execute format('revoke all on public.%I from anon, authenticated', v);
    execute format('grant select on public.%I to authenticated', v);
  end loop;
end $$;
revoke execute on all functions in schema public from public, anon;
revoke execute on all functions in schema private from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.ingest_lead(jsonb, uuid), private.distance_km(double precision, double precision, double precision, double precision) to authenticated;
grant execute on function public.crm_current_tenant_id(), public.crm_current_user_role(), public.crm_can_manage_tenant(),
  public.create_agency(text, text, text), public.invite_details(text), public.accept_invite(text), public.crm_contact_exists(text, text),
  public.reassign_lead(uuid, text, text), public.ensure_lead_deal(uuid, text), public.bulk_ingest_leads(jsonb, uuid),
  public.run_property_recommendations(uuid, integer), public.get_property_recommendations(uuid, integer) to authenticated;
grant execute on function public.invite_details(text) to anon;
