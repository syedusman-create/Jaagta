-- Jaagta Real Estate: a new agency needs an invite from Jaagta.

-- The people at Jaagta who may invite agencies. Nobody can add themselves: a row is
-- added with admin access to the database. It gives no access to any agency's data.
create table public.platform_admins (
  user_id text primary key references auth."user"(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.platform_admins enable row level security;
revoke all on public.platform_admins from anon, authenticated;

create function public.is_platform_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_admins where user_id = auth.uid())
$$;

create table public.agency_invites (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default replace(gen_random_uuid()::text, '-', ''),
  agency_name text not null check (length(trim(agency_name)) between 1 and 120),
  created_by text default auth.uid() references auth."user"(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  used_at timestamptz,
  tenant_id uuid references public.tenants(id) on delete set null
);
alter table public.agency_invites enable row level security;
create policy agency_invites_select on public.agency_invites for select to authenticated using ((select public.is_platform_admin()));
create policy agency_invites_insert on public.agency_invites for insert to authenticated with check ((select public.is_platform_admin()));
create policy agency_invites_delete on public.agency_invites for delete to authenticated using ((select public.is_platform_admin()) and used_at is null);
revoke all on public.agency_invites from anon, authenticated;
grant select, delete, insert (agency_name) on public.agency_invites to authenticated;

-- What the start page may show to someone holding the link.
create function public.agency_invite_details(p_code text) returns table (agency_name text)
language sql stable security definer set search_path = '' as $$
  select i.agency_name from public.agency_invites i where i.code = p_code and i.used_at is null and i.expires_at > now()
$$;

-- As before, but only with an invite, which works once.
drop function public.create_agency(text, text, text);
create function public.create_agency(p_code text, p_agency_name text, p_full_name text, p_phone text default null)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_user text := auth.uid();
  v_tenant uuid;
  v_code text;
  v_pipeline uuid;
  v_invite uuid;
begin
  if v_user is null then raise exception 'Please sign in first.'; end if;
  if nullif(trim(p_agency_name), '') is null or nullif(trim(p_full_name), '') is null then
    raise exception 'Enter your name and your agency''s name.';
  end if;
  if exists (select 1 from public.users where id = v_user) then raise exception 'You already belong to an agency.'; end if;

  select i.id into v_invite from public.agency_invites i where i.code = p_code and i.used_at is null and i.expires_at > now() for update;
  if not found then raise exception 'This invite has expired or was already used. Ask Jaagta for a new one.'; end if;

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
  update public.agency_invites set used_at = now(), tenant_id = v_tenant where id = v_invite;
  return v_tenant;
end $$;

revoke execute on function public.is_platform_admin(), public.agency_invite_details(text), public.create_agency(text, text, text, text) from public, anon, authenticated;
grant execute on function public.is_platform_admin(), public.create_agency(text, text, text, text) to authenticated;
grant execute on function public.agency_invite_details(text) to anon, authenticated;

-- Invites open at /start, so no agency's website can have that address.
alter table public.agency_sites add constraint agency_sites_slug_start check (slug <> 'start');
