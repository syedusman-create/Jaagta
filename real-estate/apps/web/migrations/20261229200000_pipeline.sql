-- Jaagta Real Estate: from a buyer's stage to a closed sale.
--
-- A lead and its deal share one stage. Giving a lead a stage opens its deal,
-- and moving either of them moves the other. Won and Lost close both. The home
-- being sold is reserved at Booking and sold (or leased) at Won, and becomes
-- available again if the sale falls through.

alter table public.deals add column unit_id uuid,
  add foreign key (unit_id, tenant_id) references public.units(id, tenant_id) on delete set null (unit_id);
create index deals_unit_idx on public.deals (unit_id);

create function private.stage_type(p_stage uuid) returns public.deal_stage_type
language sql stable security definer set search_path = '' as $$
  select s.stage_type from public.pipeline_stages s where s.id = p_stage
$$;

-- Leads --------------------------------------------------------------------

create function private.lead_closing() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if private.stage_type(new.status_id) in ('closed_won', 'closed_lost') then
    new.closed_at := coalesce(new.closed_at, now());
  elsif new.closed_at is not null then
    if exists (select 1 from public.leads l where l.tenant_id = new.tenant_id and l.person_id = new.person_id and l.id <> new.id and l.closed_at is null) then
      raise exception 'This buyer has contacted you again and has a newer open lead. Use that one.';
    end if;
    new.closed_at := null;
  end if;
  return new;
end $$;
create trigger lead_closing before insert or update of status_id on public.leads for each row execute function private.lead_closing();

create function private.lead_to_deal() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status_id is not null then
    insert into public.deals (tenant_id, workspace_id, lead_id, owner_user_id, pipeline_id, stage_id, deal_name)
    values (new.tenant_id, new.workspace_id, new.id, new.assigned_user_id, new.pipeline_id, new.status_id,
      (select p.display_name from public.people p where p.id = new.person_id))
    on conflict (lead_id) do nothing;
  end if;
  update public.deals d set stage_id = new.status_id where d.lead_id = new.id and d.stage_id is distinct from new.status_id;
  -- An open sale goes with the buyer to the new agent
  update public.deals d set owner_user_id = new.assigned_user_id
  where d.lead_id = new.id and d.closed_at is null and d.owner_user_id is distinct from new.assigned_user_id;
  -- No more calls to a buyer who is gone
  if private.stage_type(new.status_id) = 'closed_lost' then
    update public.tasks t set status = 'cancelled' where t.lead_id = new.id and t.status in ('pending', 'in_progress');
  end if;
  return null;
end $$;
create trigger lead_to_deal after insert or update of status_id, assigned_user_id on public.leads for each row execute function private.lead_to_deal();

-- Deals --------------------------------------------------------------------

create function private.deal_stage() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_type public.deal_stage_type := private.stage_type(new.stage_id); v_price numeric;
begin
  new.status := case when v_type = 'closed_won' then 'won' when v_type = 'closed_lost' then 'lost' when new.status = 'paused' then 'paused' else 'open' end;
  new.closed_at := case when new.status in ('won', 'lost') then coalesce(new.closed_at, now()) end;
  if new.status <> 'lost' then new.lost_reason := null; end if;
  if new.unit_id is not null then
    -- One sale at a time for each home
    select u.asking_price into v_price from public.units u where u.id = new.unit_id and u.tenant_id = new.tenant_id for update;
    new.deal_value := coalesce(new.deal_value, v_price);
    if v_type in ('under_contract', 'closed_won') and exists (
      select 1 from public.deals d where d.unit_id = new.unit_id and d.id <> new.id and private.stage_type(d.stage_id) in ('under_contract', 'closed_won')) then
      raise exception 'This home is already booked for another buyer.';
    end if;
  end if;
  return new;
end $$;
create trigger deal_stage before insert or update on public.deals for each row execute function private.deal_stage();

create function private.deal_after() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_type public.deal_stage_type := private.stage_type(new.stage_id);
begin
  update public.leads l set status_id = new.stage_id where l.id = new.lead_id and l.status_id is distinct from new.stage_id;
  update public.leads l set lost_reason = new.lost_reason where l.id = new.lead_id and l.lost_reason is distinct from new.lost_reason;

  if tg_op = 'UPDATE' then
    if old.unit_id is not null and private.stage_type(old.stage_id) in ('under_contract', 'closed_won')
       and (new.unit_id is distinct from old.unit_id or v_type is null or v_type not in ('under_contract', 'closed_won')) then
      update public.units u set status = 'available' where u.id = old.unit_id and u.status in ('reserved', 'sold', 'leased');
    end if;
  end if;
  if new.unit_id is not null and v_type in ('under_contract', 'closed_won') then
    update public.units u set status = x.s from (select (case when v_type = 'under_contract' then 'reserved'
      when exists (select 1 from public.requirements r where r.lead_id = new.lead_id and r.is_active and r.requirement_type in ('rent', 'lease')) then 'leased'
      else 'sold' end)::public.crm_unit_status as s) x
    where u.id = new.unit_id and u.status <> x.s;
  end if;
  return null;
end $$;
create trigger deal_after after insert or update on public.deals for each row execute function private.deal_after();

-- Leads that were given a stage before this
update public.leads set status_id = status_id where status_id is not null;

-- Contact ------------------------------------------------------------------

-- Records a call, finishes the calls that were due, and plans the next one.
create function public.log_call(p_lead_id uuid, p_outcome public.crm_call_outcome, p_notes text default null, p_next_at timestamptz default null)
returns void
language plpgsql set search_path = '' as $$
declare v_lead public.leads%rowtype;
begin
  select l.* into v_lead from public.leads l where l.id = p_lead_id;
  if not found then raise exception 'Lead not found.'; end if;
  insert into public.calls (tenant_id, lead_id, person_id, outcome, notes) values (v_lead.tenant_id, v_lead.id, v_lead.person_id, p_outcome, nullif(trim(p_notes), ''));
  update public.tasks set status = 'completed', completed_at = now()
  where lead_id = p_lead_id and task_type in ('call', 'callback', 'followup') and status in ('pending', 'in_progress') and scheduled_at <= now();
  if p_next_at is not null then
    insert into public.tasks (tenant_id, lead_id, person_id, assigned_to, task_type, title, scheduled_at, due_at)
    values (v_lead.tenant_id, v_lead.id, v_lead.person_id, coalesce(v_lead.assigned_user_id, auth.uid()), 'followup',
      left('Follow up with ' || (select p.display_name from public.people p where p.id = v_lead.person_id), 200), p_next_at, p_next_at);
  end if;
end $$;

create function public.update_my_profile(p_full_name text, p_phone text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if nullif(trim(p_full_name), '') is null then raise exception 'Enter your name.'; end if;
  update public.users set full_name = left(trim(p_full_name), 120), phone = nullif(trim(p_phone), '') where id = auth.uid() and is_active;
  if not found then raise exception 'Please sign in first.'; end if;
end $$;

-- Imports: also takes temperature, priority, score, job and owner, and knows a
-- phone number again with or without +91.
create or replace function private.ingest_lead(p_row jsonb, p_workspace_id uuid) returns jsonb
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
    select f.person_id into v_person from public.person_phones f where f.tenant_id = v_tenant
      and (f.normalized_phone = v_phone_norm or (length(regexp_replace(v_phone_norm, '\D', '', 'g')) >= 10
        and length(regexp_replace(f.normalized_phone, '\D', '', 'g')) >= 10 and right(f.normalized_phone, 10) = right(v_phone_norm, 10)))
    order by (f.normalized_phone = v_phone_norm) desc limit 1;
  end if;
  v_known := v_person is not null;
  if not v_known then
    insert into public.people (tenant_id, workspace_id, first_name, last_name, display_name, occupation, company_name, preferred_language)
    values (v_tenant, p_workspace_id, v_first, v_last,
      coalesce(nullif(trim(p_row->>'display_name'), ''), nullif(concat_ws(' ', v_first, v_last), ''), v_phone, v_email),
      nullif(trim(p_row->>'occupation'), ''), nullif(trim(p_row->>'company_name'), ''), nullif(trim(p_row->>'preferred_language'), ''))
    returning id into v_person;
  end if;
  if v_phone_norm is not null and not exists (select 1 from public.person_phones x where x.person_id = v_person and right(x.normalized_phone, 10) = right(v_phone_norm, 10)) then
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
    v_owner := nullif(p_row->>'assigned_user_id', '');
    insert into public.leads (tenant_id, workspace_id, person_id, assigned_user_id, temperature, priority, lead_score, notes, metadata)
    values (v_tenant, p_workspace_id, v_person, v_owner,
      coalesce(nullif(p_row->>'temperature', ''), 'cold')::public.crm_lead_temperature, coalesce(nullif(p_row->>'priority', ''), 'normal')::public.crm_lead_priority,
      nullif(p_row->>'lead_score', '')::numeric, nullif(trim(p_row->>'notes'), ''), jsonb_build_object('source', v_source_name))
    returning id into v_lead;
  end if;
  if not exists (select 1 from public.requirements r where r.lead_id = v_lead)
     and concat(p_row->>'budget_min', p_row->>'budget_max', p_row->>'bedrooms_min', p_row->>'bedrooms_max', p_row->>'preferred_location') <> '' then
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

revoke execute on function private.stage_type(uuid), private.lead_closing(), private.lead_to_deal(), private.deal_stage(), private.deal_after(),
  public.log_call(uuid, public.crm_call_outcome, text, timestamptz), public.update_my_profile(text, text) from public, anon;
grant execute on function public.log_call(uuid, public.crm_call_outcome, text, timestamptz), public.update_my_profile(text, text) to authenticated;
