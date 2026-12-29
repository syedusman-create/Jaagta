-- Jaagta Real Estate: site visits.
--
-- A visit belongs to a buyer and is always with the agent who has that buyer.
-- Booking one moves the buyer to the Site visit stage, plans a reminder for the
-- evening before, and keeps the agent from being in two places at once.

create table public.site_visits (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.crm_current_tenant_id() references public.tenants(id) on delete cascade,
  lead_id uuid not null,
  agent_id text,
  starts_at timestamptz not null,
  minutes integer not null default 60 check (minutes between 15 and 480),
  meeting_point text check (length(meeting_point) <= 300),
  notes text check (length(notes) <= 2000),
  status text not null default 'booked' check (status in ('booked', 'done', 'missed', 'cancelled')),
  feedback text check (length(feedback) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, tenant_id),
  foreign key (lead_id, tenant_id) references public.leads(id, tenant_id) on delete cascade,
  foreign key (agent_id, tenant_id) references public.users(id, tenant_id) on delete set null (agent_id)
);
create index site_visits_tenant_idx on public.site_visits (tenant_id, starts_at);
create index site_visits_agent_idx on public.site_visits (agent_id, starts_at);
create index site_visits_lead_idx on public.site_visits (lead_id, starts_at desc);
create trigger touch_updated_at before update on public.site_visits for each row execute function private.touch_updated_at();

create table public.site_visit_homes (
  visit_id uuid not null,
  unit_id uuid not null,
  tenant_id uuid not null default public.crm_current_tenant_id() references public.tenants(id) on delete cascade,
  primary key (visit_id, unit_id),
  foreign key (visit_id, tenant_id) references public.site_visits(id, tenant_id) on delete cascade,
  foreign key (unit_id, tenant_id) references public.units(id, tenant_id) on delete cascade
);
create index site_visit_homes_unit_idx on public.site_visit_homes (unit_id);

alter table public.tasks add column visit_id uuid,
  add foreign key (visit_id, tenant_id) references public.site_visits(id, tenant_id) on delete cascade;
create index tasks_visit_idx on public.tasks (visit_id);

-- Who may see and change them: whoever may see the buyer
alter table public.site_visits enable row level security;
alter table public.site_visit_homes enable row level security;
create policy site_visits_all on public.site_visits for all to authenticated
  using (tenant_id = (select public.crm_current_tenant_id()) and lead_id in (select l.id from public.leads l))
  with check (tenant_id = (select public.crm_current_tenant_id()) and lead_id in (select l.id from public.leads l));
create policy site_visit_homes_all on public.site_visit_homes for all to authenticated
  using (tenant_id = (select public.crm_current_tenant_id()) and visit_id in (select v.id from public.site_visits v))
  with check (tenant_id = (select public.crm_current_tenant_id()) and visit_id in (select v.id from public.site_visits v));
revoke all on public.site_visits, public.site_visit_homes from anon, authenticated;
grant select, insert, update on public.site_visits to authenticated;
grant select, insert, delete on public.site_visit_homes to authenticated;

-- Rules --------------------------------------------------------------------

create function private.visit_check() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_clash timestamptz;
begin
  if tg_op = 'INSERT' then
    select coalesce(l.assigned_user_id, auth.uid()) into new.agent_id from public.leads l where l.id = new.lead_id and l.tenant_id = new.tenant_id;
  end if;
  if new.status = 'booked' and new.agent_id is not null
     and (tg_op = 'INSERT' or (new.starts_at, new.minutes, new.status, new.agent_id) is distinct from (old.starts_at, old.minutes, old.status, old.agent_id)) then
    -- Locks the agent, so two bookings made together can't both pass
    perform 1 from public.users u where u.id = new.agent_id for update;
    select v.starts_at into v_clash from public.site_visits v
    where v.agent_id = new.agent_id and v.tenant_id = new.tenant_id and v.id <> new.id and v.status = 'booked'
      and v.starts_at < new.starts_at + make_interval(mins => new.minutes)
      and new.starts_at < v.starts_at + make_interval(mins => v.minutes)
    order by v.starts_at limit 1;
    if found then
      raise exception '% already has a visit at %. Choose another time.',
        (select u.full_name from public.users u where u.id = new.agent_id), to_char(v_clash at time zone 'Asia/Kolkata', 'FMDD Mon, FMHH12:MI am');
    end if;
  end if;
  return new;
end $$;
create trigger visit_check before insert or update on public.site_visits for each row execute function private.visit_check();

create function private.visit_after() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_lead public.leads%rowtype;
  v_name text;
  v_stage uuid;
  v_remind timestamptz := ((new.starts_at at time zone 'Asia/Kolkata')::date - 1 + time '18:00') at time zone 'Asia/Kolkata';
  v_tomorrow timestamptz := ((now() at time zone 'Asia/Kolkata')::date + 1 + time '10:00') at time zone 'Asia/Kolkata';
begin
  select l.* into v_lead from public.leads l where l.id = new.lead_id;
  select p.display_name into v_name from public.people p where p.id = v_lead.person_id;

  if tg_op = 'INSERT' then
    -- Forward only: a buyer who is already negotiating stays there
    if v_lead.status_id is null or private.stage_type(v_lead.status_id) = 'qualification' then
      select s.id into v_stage from public.pipeline_stages s where s.pipeline_id = v_lead.pipeline_id and s.stage_type = 'viewing' order by s.display_order limit 1;
      if v_stage is not null then update public.leads l set status_id = v_stage where l.id = new.lead_id; end if;
    end if;
  elsif (new.starts_at, new.status, new.agent_id) is not distinct from (old.starts_at, old.status, old.agent_id) then
    return null;
  end if;

  -- The reminder follows the visit
  update public.tasks t set status = 'cancelled' where t.visit_id = new.id and t.task_type = 'confirm_viewing' and t.status in ('pending', 'in_progress');
  if new.status = 'booked' and v_remind > now() then
    insert into public.tasks (tenant_id, lead_id, person_id, assigned_to, task_type, title, scheduled_at, due_at, visit_id)
    values (new.tenant_id, new.lead_id, v_lead.person_id, new.agent_id, 'confirm_viewing', left('Confirm the visit with ' || v_name, 200), v_remind, new.starts_at, new.id);
  end if;

  if tg_op = 'UPDATE' and new.status is distinct from old.status and new.status in ('done', 'missed') then
    if new.status = 'done' then
      update public.leads l set first_contact_at = coalesce(l.first_contact_at, now()), last_contact_at = now() where l.id = new.lead_id;
      insert into public.property_interactions (tenant_id, person_id, lead_id, project_id, unit_id, agent_id, interaction_type, source, notes)
      select new.tenant_id, v_lead.person_id, new.lead_id, u.project_id, u.id, new.agent_id, 'visited', 'Site visit', new.feedback
      from public.site_visit_homes h join public.units u on u.id = h.unit_id where h.visit_id = new.id;
    end if;
    if v_lead.closed_at is null then
      insert into public.tasks (tenant_id, lead_id, person_id, assigned_to, task_type, title, scheduled_at, due_at, visit_id)
      values (new.tenant_id, new.lead_id, v_lead.person_id, new.agent_id, case when new.status = 'done' then 'viewing_followup' else 'callback' end::public.crm_task_type,
        left(case when new.status = 'done' then 'Ask ' || v_name || ' about the visit' else 'Plan a new visit with ' || v_name end, 200), v_tomorrow, v_tomorrow, new.id);
    end if;
  end if;
  return null;
end $$;
create trigger visit_after after insert or update on public.site_visits for each row execute function private.visit_after();

-- Visits still to come go with the buyer to a new agent, and stop when the buyer is lost
create function private.lead_visits() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if private.stage_type(new.status_id) = 'closed_lost' then
    update public.site_visits v set status = 'cancelled' where v.lead_id = new.id and v.status = 'booked';
  elsif new.assigned_user_id is not null then
    update public.site_visits v set agent_id = new.assigned_user_id
    where v.lead_id = new.id and v.status = 'booked' and v.agent_id is distinct from new.assigned_user_id;
  end if;
  return null;
end $$;
create trigger lead_visits after update of status_id, assigned_user_id on public.leads for each row execute function private.lead_visits();

-- Screens ------------------------------------------------------------------

-- Books a visit, or changes one that is still to come. Home ids are separated
-- by commas, here and in visit_list, because plain text passes any API unchanged.
create function public.save_visit(p_lead_id uuid, p_starts_at timestamptz, p_minutes integer default 60, p_unit_ids text default '',
  p_meeting_point text default null, p_notes text default null, p_visit_id uuid default null) returns uuid
language plpgsql set search_path = '' as $$
declare v_id uuid := p_visit_id;
begin
  if p_starts_at is null or p_starts_at <= now() then raise exception 'Choose a time in the future.'; end if;
  if not exists (select 1 from public.leads l where l.id = p_lead_id) then raise exception 'Buyer not found.'; end if;
  if exists (select 1 from public.leads l where l.id = p_lead_id and l.closed_at is not null) then
    raise exception 'This sale is closed. Change its stage before you book a visit.';
  end if;
  if v_id is null then
    insert into public.site_visits (lead_id, starts_at, minutes, meeting_point, notes)
    values (p_lead_id, p_starts_at, p_minutes, nullif(trim(p_meeting_point), ''), nullif(trim(p_notes), '')) returning id into v_id;
  else
    update public.site_visits v set starts_at = p_starts_at, minutes = p_minutes, meeting_point = nullif(trim(p_meeting_point), ''), notes = nullif(trim(p_notes), '')
    where v.id = v_id and v.lead_id = p_lead_id and v.status = 'booked';
    if not found then raise exception 'This visit can no longer be changed.'; end if;
    delete from public.site_visit_homes h where h.visit_id = v_id;
  end if;
  insert into public.site_visit_homes (visit_id, unit_id) select v_id, x from (select distinct unnest(string_to_array(p_unit_ids, ','))::uuid as x) y;
  return v_id;
end $$;

create function public.finish_visit(p_visit_id uuid, p_status text, p_feedback text default null) returns void
language plpgsql set search_path = '' as $$
begin
  if p_status is null or p_status not in ('done', 'missed', 'cancelled') then raise exception 'Choose what happened.'; end if;
  if p_status <> 'cancelled' and exists (select 1 from public.site_visits v where v.id = p_visit_id and v.starts_at > now()) then
    raise exception 'This visit has not started yet.';
  end if;
  update public.site_visits v set status = p_status, feedback = nullif(trim(p_feedback), '') where v.id = p_visit_id and v.status = 'booked';
  if not found then raise exception 'This visit is already finished.'; end if;
end $$;

create view public.visit_list with (security_invoker = true) as
select v.id, v.tenant_id, v.lead_id, v.agent_id, a.full_name as agent_name, a.phone as agent_phone, v.starts_at, v.minutes, v.meeting_point, v.notes, v.status, v.feedback,
  p.display_name as buyer_name,
  (select f.phone_number from public.person_phones f where f.person_id = p.id order by f.is_primary desc, f.created_at limit 1) as phone,
  coalesce(h.unit_ids, '') as unit_ids, h.homes, h.homes_for_buyer
from public.site_visits v
join public.leads l on l.id = v.lead_id
join public.people p on p.id = l.person_id
left join public.users a on a.id = v.agent_id
left join lateral (
  select string_agg(u.id::text, ',' order by j.name, u.unit_number) as unit_ids,
    string_agg(concat_ws(' ', j.name, u.unit_number), ', ' order by j.name, u.unit_number) as homes,
    -- Leaves out the unit number, like the agency's website
    string_agg(distinct concat_ws(' ', u.bedrooms::text || ' BHK at', j.name), ', ') as homes_for_buyer
  from public.site_visit_homes x join public.units u on u.id = x.unit_id join public.projects j on j.id = u.project_id where x.visit_id = v.id) h on true;
revoke all on public.visit_list from anon, authenticated;
grant select on public.visit_list to authenticated;

revoke execute on function private.visit_check(), private.visit_after(), private.lead_visits(),
  public.save_visit(uuid, timestamptz, integer, text, text, text, uuid), public.finish_visit(uuid, text, text) from public, anon;
grant execute on function public.save_visit(uuid, timestamptz, integer, text, text, text, uuid), public.finish_visit(uuid, text, text) to authenticated;
