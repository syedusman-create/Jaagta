-- Jaagta Real Estate: each agency's public website and its enquiry form.
--
-- Visitors never read a table. They get only what agency_site() returns and
-- can only send an enquiry through send_enquiry().

create table public.agency_sites (
  tenant_id uuid primary key default public.crm_current_tenant_id() references public.tenants(id) on delete cascade,
  slug text not null unique
    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) between 3 and 40)
    check (slug not in ('about','account','admin','api','app','assets','auth','blog','clinic','clinics','contact','dashboard','demo','help','home',
      'icon','invite','jaagta','join','legal','login','logout','pricing','privacy','public','real-estate','realestate','robots','settings','signin','signup',
      'site','sitemap','static','status','support','terms','unauthorized','welcome','www')),
  is_published boolean not null default false,
  headline text check (length(headline) <= 120),
  about text check (length(about) <= 2000),
  areas text check (length(areas) <= 200),
  phone text check (length(phone) <= 20),
  whatsapp text check (length(whatsapp) <= 20),
  email text check (length(email) <= 200),
  rera_number text check (length(rera_number) <= 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger touch_updated_at before update on public.agency_sites for each row execute function private.touch_updated_at();

alter table public.agency_sites enable row level security;
revoke all on public.agency_sites from anon, authenticated;
grant select on public.agency_sites to authenticated;
create policy agency_sites_select on public.agency_sites for select to authenticated using (tenant_id = (select public.crm_current_tenant_id()));
create policy agency_sites_insert on public.agency_sites for insert to authenticated
  with check (tenant_id = (select public.crm_current_tenant_id()) and (select public.crm_can_manage_tenant()));
create policy agency_sites_update on public.agency_sites for update to authenticated
  using (tenant_id = (select public.crm_current_tenant_id()) and (select public.crm_can_manage_tenant()))
  with check (tenant_id = (select public.crm_current_tenant_id()));
grant insert (slug, is_published, headline, about, areas, phone, whatsapp, email, rera_number),
  update (slug, is_published, headline, about, areas, phone, whatsapp, email, rera_number) on public.agency_sites to authenticated;

alter table public.listings add column show_on_website boolean not null default true;
create index lead_source_records_recent_idx on public.lead_source_records (tenant_id, received_at);

-- The homes an agency shows: active listings of homes that are still available.
create function private.site_listings(p_tenant uuid) returns setof public.listings
language sql stable set search_path = '' as $$
  select l.* from public.listings l join public.units u on u.id = l.unit_id
  where l.tenant_id = p_tenant and l.status = 'active' and l.show_on_website
    and (l.expires_at is null or l.expires_at > now()) and u.status = 'available'
$$;

-- Everything a visitor may see. Leaves out the unit number, the owner and the
-- agency's own asking price on the unit.
create function public.agency_site(p_slug text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', t.name, 'slug', s.slug, 'headline', s.headline, 'about', s.about, 'areas', s.areas,
    'phone', s.phone, 'whatsapp', s.whatsapp, 'email', s.email, 'rera_number', s.rera_number,
    'homes', coalesce((
      select jsonb_agg(h.home order by h.created_at desc) from (
        select l.created_at, jsonb_build_object(
          'id', l.id, 'project', p.name, 'property_type', p.property_type, 'locality', a.name, 'city', p.city,
          'project_status', p.status, 'possession_date', p.possession_date, 'rera_number', p.rera_number,
          'listing_type', l.listing_type, 'price', l.asking_price, 'rent', l.rent_amount, 'deposit', l.deposit_amount,
          'maintenance', l.maintenance_amount, 'available_from', l.available_from, 'furnishing', l.furnishing, 'description', l.description,
          'bedrooms', u.bedrooms, 'bathrooms', u.bathrooms, 'floor', u.floor_number, 'facing', u.facing, 'parking', u.parking_count,
          'carpet_area', u.carpet_area_sqft, 'builtup_area', u.builtup_area_sqft, 'super_builtup_area', u.super_builtup_area_sqft) as home
        from private.site_listings(s.tenant_id) l
        join public.units u on u.id = l.unit_id
        join public.projects p on p.id = u.project_id
        left join public.locations a on a.id = p.location_id
        order by l.created_at desc limit 200) h), '[]'))
  from public.agency_sites s join public.tenants t on t.id = s.tenant_id
  where s.slug = lower(p_slug) and s.is_published and t.is_active
$$;

-- An enquiry from a visitor: finds or adds the buyer, keeps one open lead for
-- them, and gives the agent a task to call back. Returns nothing, so a visitor
-- can't learn who is already a contact.
create function public.send_enquiry(p_slug text, p_name text, p_phone text, p_message text default null, p_listing_id uuid default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_tenant uuid; v_listing public.listings%rowtype; v_home text; v_person uuid; v_lead uuid; v_owner text; v_source uuid;
  v_name text := trim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g');
  v_message text := nullif(trim(p_message), '');
  v_recent integer; v_same integer;
begin
  select s.tenant_id into v_tenant from public.agency_sites s join public.tenants t on t.id = s.tenant_id
  where s.slug = lower(p_slug) and s.is_published and t.is_active;
  if v_tenant is null then raise exception 'This website is not available.'; end if;
  if length(v_name) not between 2 and 80 then raise exception 'Please enter your name.'; end if;
  if v_phone !~ '^\+?[0-9]{10,15}$' then raise exception 'Please enter a phone number with at least 10 digits.'; end if;
  if length(v_message) > 1000 then raise exception 'Please keep your message under 1,000 characters.'; end if;

  -- One at a time for each agency, so the limits hold and a double tap adds one buyer.
  perform pg_advisory_xact_lock(hashtextextended('enquiry' || v_tenant::text, 0));
  insert into public.lead_sources (tenant_id, name, platform, source_type) values (v_tenant, 'Website', 'website', 'website')
  on conflict (tenant_id, name) do nothing;
  select id into v_source from public.lead_sources where tenant_id = v_tenant and name = 'Website';
  select count(*), count(*) filter (where right(r.raw_payload->>'phone', 10) = right(v_phone, 10)) into v_recent, v_same
  from public.lead_source_records r where r.tenant_id = v_tenant and r.source_id = v_source and r.received_at > now() - interval '1 hour';
  if v_recent >= 60 or v_same >= 5 then raise exception 'Too many enquiries just now. Please call instead.'; end if;

  if p_listing_id is not null then
    select l.* into v_listing from private.site_listings(v_tenant) l where l.id = p_listing_id;
    select concat_ws(' ', trim(to_char(u.bedrooms, 'FM990.#'), '.') || ' BHK', p.name, '(' || u.unit_number || ')') into v_home
    from public.units u join public.projects p on p.id = u.project_id where u.id = v_listing.unit_id;
  end if;

  select f.person_id into v_person from public.person_phones f
  where f.tenant_id = v_tenant and length(regexp_replace(f.normalized_phone, '\D', '', 'g')) >= 10
    and right(f.normalized_phone, 10) = right(v_phone, 10)
  order by f.created_at limit 1;
  if v_person is null then
    insert into public.people (tenant_id, display_name, first_name) values (v_tenant, v_name, v_name) returning id into v_person;
    insert into public.person_phones (tenant_id, person_id, phone_number, normalized_phone, is_primary) values (v_tenant, v_person, v_phone, v_phone, true);
  end if;

  select l.id, l.assigned_user_id into v_lead, v_owner from public.leads l where l.tenant_id = v_tenant and l.person_id = v_person and l.closed_at is null;
  if v_lead is null then
    select u.id into v_owner from public.users u where u.tenant_id = v_tenant and u.is_active and (u.id = v_listing.agent_id or u.role = 'admin')
    order by (u.id = v_listing.agent_id) desc nulls last, u.created_at limit 1;
    insert into public.leads (tenant_id, person_id, assigned_user_id, temperature, notes, metadata)
    values (v_tenant, v_person, v_owner, 'warm', v_message, '{"source":"Website"}') returning id into v_lead;
  end if;
  insert into public.lead_source_records (tenant_id, lead_id, source_id, raw_payload)
  values (v_tenant, v_lead, v_source, jsonb_strip_nulls(jsonb_build_object('name', v_name, 'phone', v_phone, 'message', v_message, 'listing_id', v_listing.id, 'home', v_home)));
  insert into public.tasks (tenant_id, lead_id, person_id, assigned_to, task_type, title, description, priority, scheduled_at)
  values (v_tenant, v_lead, v_person, v_owner, 'callback', left('Website enquiry from ' || v_name, 200),
    concat_ws(E'\n', 'Phone: ' || v_phone, 'Home: ' || v_home, v_message), 'high', now());
end $$;

revoke execute on function private.site_listings(uuid), public.agency_site(text), public.send_enquiry(text, text, text, text, uuid) from public, anon;
grant execute on function public.agency_site(text), public.send_enquiry(text, text, text, text, uuid) to anon, authenticated;
