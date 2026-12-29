-- Jaagta Real Estate: alerts on a person's phone when a buyer writes.
--
-- A phone or computer where someone turned alerts on. The address belongs to that
-- browser, at Google, Apple, Mozilla or Microsoft; the server sends to no other.
create table public.alert_devices (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id text not null references public.users(id) on delete cascade,
  endpoint text not null unique check (length(endpoint) <= 1000 and endpoint ~
    '^https://(fcm\.googleapis\.com|web\.push\.apple\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)/'),
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{80,100}$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{16,40}$'),
  created_at timestamptz not null default now()
);
create index alert_devices_user_idx on public.alert_devices (user_id);
create index alert_devices_tenant_idx on public.alert_devices (tenant_id);
alter table public.alert_devices enable row level security;
create policy alert_devices_select on public.alert_devices for select to authenticated using (user_id = (select auth.uid()));
create policy alert_devices_delete on public.alert_devices for delete to authenticated using (user_id = (select auth.uid()));
revoke all on public.alert_devices from anon, authenticated;
grant select, delete on public.alert_devices to authenticated;

-- A shared phone gives the same address to the next person, so it moves to them.
create function public.save_alert_device(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user text := auth.uid(); v_tenant uuid := public.crm_current_tenant_id();
begin
  if v_user is null or v_tenant is null then raise exception 'Please sign in first.'; end if;
  delete from public.alert_devices where endpoint = p_endpoint;
  insert into public.alert_devices (tenant_id, user_id, endpoint, p256dh, auth) values (v_tenant, v_user, p_endpoint, p_p256dh, p_auth);
  -- The ten newest are plenty for one person
  delete from public.alert_devices d where d.user_id = v_user and d.id not in
    (select n.id from public.alert_devices n where n.user_id = v_user order by n.created_at desc, n.id limit 10);
end $$;

-- Enquiries that nobody has been alerted to yet
create table private.enquiry_alerts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  lead_id uuid not null references public.leads(id) on delete cascade,
  buyer text not null,
  home text,
  created_at timestamptz not null default now()
);
create index enquiry_alerts_tenant_idx on private.enquiry_alerts (tenant_id);
create index enquiry_alerts_lead_idx on private.enquiry_alerts (lead_id);

-- Someone in the agency who adds a buyer is signed in; a buyer who writes is not.
create function private.enquiry_received() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null and exists (select 1 from public.lead_sources s where s.id = new.source_id and s.source_type <> 'import') then
    insert into private.enquiry_alerts (tenant_id, lead_id, buyer, home)
    select new.tenant_id, new.lead_id, coalesce(new.raw_payload->>'name', p.display_name, 'A buyer'), new.raw_payload->>'home'
    from public.leads l join public.people p on p.id = l.person_id where l.id = new.lead_id;
  end if;
  return null;
end $$;
create trigger enquiry_received after insert on public.lead_source_records for each row execute function private.enquiry_received();

-- The website's server sends the alerts while nobody is signed in, so it proves itself
-- with a key. Only the key's SHA-256 is kept here, added with admin access.
create table private.alert_key (only_one boolean primary key default true check (only_one), sha256 text not null);
create function private.is_alert_key(p_key text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.alert_key k where k.sha256 = encode(sha256(convert_to(p_key, 'UTF8')), 'hex'))
$$;

-- Takes the waiting alerts, each once: to the buyer's agent, or to the managers when there is none.
create function public.take_enquiry_alerts(p_key text)
returns table (lead_id uuid, buyer text, home text, endpoint text, p256dh text, auth text)
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_alert_key(p_key) then raise exception 'Wrong key.'; end if;
  return query
  with taken as (
    delete from private.enquiry_alerts a where a.id in (select w.id from private.enquiry_alerts w order by w.created_at limit 20 for update skip locked)
    returning a.*
  )
  select t.lead_id, t.buyer, t.home, d.endpoint, d.p256dh, d.auth
  from taken t join public.leads l on l.id = t.lead_id
  join public.users u on u.tenant_id = t.tenant_id and u.is_active
    and (u.id = l.assigned_user_id or (u.role in ('admin', 'manager')
      and not exists (select 1 from public.users o where o.id = l.assigned_user_id and o.is_active)))
  join public.alert_devices d on d.user_id = u.id and d.tenant_id = t.tenant_id
  -- An old alert would only confuse; the enquiry is in the inbox
  where t.created_at > now() - interval '1 hour';
end $$;

-- A browser where alerts were turned off, or that is gone
create function public.drop_alert_device(p_key text, p_endpoint text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_alert_key(p_key) then raise exception 'Wrong key.'; end if;
  delete from public.alert_devices where endpoint = p_endpoint;
end $$;

revoke execute on function private.enquiry_received(), private.is_alert_key(text), public.save_alert_device(text, text, text),
  public.take_enquiry_alerts(text), public.drop_alert_device(text, text) from public, anon, authenticated;
grant execute on function public.save_alert_device(text, text, text) to authenticated;
grant execute on function public.take_enquiry_alerts(text), public.drop_alert_device(text, text) to anon;
