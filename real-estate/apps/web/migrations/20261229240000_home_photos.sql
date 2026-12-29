-- Jaagta Real Estate: photos of homes.
--
-- The pictures are in a private storage bucket, as homes/<id>.jpg and a smaller
-- homes/<id>-small.jpg. This table says which home each belongs to and in what
-- order. The first is the cover.
create table public.home_photos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.crm_current_tenant_id() references public.tenants(id) on delete cascade,
  unit_id uuid not null,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  foreign key (unit_id, tenant_id) references public.units(id, tenant_id) on delete cascade
);
create index home_photos_unit_idx on public.home_photos (unit_id, position);
create index home_photos_tenant_idx on public.home_photos (tenant_id);

-- Like the homes themselves: everyone in the agency sees them, managers change them
alter table public.home_photos enable row level security;
create policy home_photos_select on public.home_photos for select to authenticated using (tenant_id = (select public.crm_current_tenant_id()));
create policy home_photos_insert on public.home_photos for insert to authenticated
  with check (tenant_id = (select public.crm_current_tenant_id()) and (select public.crm_can_manage_tenant()));
create policy home_photos_update on public.home_photos for update to authenticated
  using (tenant_id = (select public.crm_current_tenant_id()) and (select public.crm_can_manage_tenant())) with check (tenant_id = (select public.crm_current_tenant_id()));
create policy home_photos_delete on public.home_photos for delete to authenticated
  using (tenant_id = (select public.crm_current_tenant_id()) and (select public.crm_can_manage_tenant()));
revoke all on public.home_photos from anon, authenticated;
grant select, delete, insert (id, unit_id), update (position) on public.home_photos to authenticated;

-- New photos go last. Twenty for each home keeps pages quick and storage small.
create function private.home_photo_added() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.units u where u.id = new.unit_id for update;
  if (select count(*) from public.home_photos h where h.unit_id = new.unit_id) >= 20 then
    raise exception 'A home can have up to 20 photos. Remove one first.';
  end if;
  new.position := coalesce((select max(h.position) + 1 from public.home_photos h where h.unit_id = new.unit_id), 0);
  return new;
end $$;
create trigger home_photo_added before insert on public.home_photos for each row execute function private.home_photo_added();
revoke execute on function private.home_photo_added() from public, anon;

-- As before, now with the ids of each home's photos.
create or replace function public.agency_site(p_slug text) returns jsonb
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
          'carpet_area', u.carpet_area_sqft, 'builtup_area', u.builtup_area_sqft, 'super_builtup_area', u.super_builtup_area_sqft,
          'photos', (select coalesce(jsonb_agg(h.id order by h.position, h.created_at), '[]') from public.home_photos h where h.unit_id = u.id)) as home
        from private.site_listings(s.tenant_id) l
        join public.units u on u.id = l.unit_id
        join public.projects p on p.id = u.project_id
        left join public.locations a on a.id = p.location_id
        order by l.created_at desc limit 200) h), '[]'))
  from public.agency_sites s join public.tenants t on t.id = s.tenant_id
  where s.slug = lower(p_slug) and s.is_published and t.is_active
$$;

-- Photos are served from /photos, so no agency's website can have that address.
alter table public.agency_sites add constraint agency_sites_slug_photos check (slug <> 'photos');
