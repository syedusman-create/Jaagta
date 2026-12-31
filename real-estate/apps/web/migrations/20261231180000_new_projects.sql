-- New projects on an agency's website, without a home of the agency's own in them,
-- and the agency's own look: its logo, colours and Instagram. Projects can have pictures.

-- Off for everyone, because it also shows the project's sizes and prices to visitors
alter table public.projects add column on_website boolean not null default false;

alter table public.agency_sites
  -- A picture in the photo storage, like the portrait
  add column logo uuid,
  add column theme text not null default 'navy' check (theme in ('navy', 'green')),
  add column instagram text check (instagram ~ '^[A-Za-z0-9._]{1,30}$');
grant insert (theme, instagram), update (theme, instagram, logo) on public.agency_sites to authenticated;

create function private.project_shown(p public.projects) returns boolean
language sql immutable set search_path = '' as $$ select p.on_website and p.status not in ('sold_out', 'inactive') $$;
revoke execute on function private.project_shown(public.projects) from public, anon, authenticated;

create or replace function private.photo_gone() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name in ('home_photos', 'project_photos') then
    insert into private.photo_trash (id, tenant_id) values (old.id, old.tenant_id) on conflict do nothing;
    return null;
  end if;
  if old.portrait is not null and (tg_op = 'DELETE' or new.portrait is distinct from old.portrait) then
    insert into private.photo_trash (id, tenant_id) values (old.portrait, old.tenant_id) on conflict do nothing;
  end if;
  if old.logo is not null and (tg_op = 'DELETE' or new.logo is distinct from old.logo) then
    insert into private.photo_trash (id, tenant_id) values (old.logo, old.tenant_id) on conflict do nothing;
  end if;
  return null;
end $$;

-- Pictures of a project, kept with the photos of homes. A 'concept' is made with a computer
-- and is always labelled so on the website, because buyers must not take it for the building.
create table public.project_photos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.crm_current_tenant_id() references public.tenants(id) on delete cascade,
  project_id uuid not null,
  kind text not null default 'photo' check (kind in ('photo', 'concept')),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  foreign key (project_id, tenant_id) references public.projects(id, tenant_id) on delete cascade
);
create index project_photos_project_idx on public.project_photos (project_id, position);
create index project_photos_tenant_idx on public.project_photos (tenant_id);
alter table public.project_photos enable row level security;
create policy project_photos_select on public.project_photos for select to authenticated using (tenant_id = (select public.crm_current_tenant_id()));
create policy project_photos_insert on public.project_photos for insert to authenticated
  with check (tenant_id = (select public.crm_current_tenant_id()) and (select public.crm_can_manage_tenant()));
create policy project_photos_update on public.project_photos for update to authenticated
  using (tenant_id = (select public.crm_current_tenant_id()) and (select public.crm_can_manage_tenant())) with check (tenant_id = (select public.crm_current_tenant_id()));
create policy project_photos_delete on public.project_photos for delete to authenticated
  using (tenant_id = (select public.crm_current_tenant_id()) and (select public.crm_can_manage_tenant()));
revoke all on public.project_photos from anon, authenticated;
grant select, delete, insert (id, project_id, kind), update (position, kind) on public.project_photos to authenticated;

create function private.project_photo_added() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.projects p where p.id = new.project_id for update;
  if (select count(*) from public.project_photos h where h.project_id = new.project_id) >= 20 then
    raise exception 'A project can have up to 20 pictures. Remove one first.';
  end if;
  new.position := coalesce((select max(h.position) + 1 from public.project_photos h where h.project_id = new.project_id), 0);
  return new;
end $$;
revoke execute on function private.project_photo_added() from public, anon;
create trigger project_photo_added before insert on public.project_photos for each row execute function private.project_photo_added();
create trigger photo_gone after delete on public.project_photos for each row execute function private.photo_gone();

drop trigger portrait_gone on public.agency_sites;
create trigger portrait_gone after delete or update of portrait, logo on public.agency_sites for each row execute function private.photo_gone();

-- What a visitor sees, and what search engines list. As before, with the above added.
create or replace function public.agency_site(p_slug text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', t.name, 'slug', s.slug, 'headline', s.headline, 'about', s.about, 'areas', s.areas,
    'phone', s.phone, 'whatsapp', s.whatsapp, 'email', s.email, 'rera_number', s.rera_number,
    'agent_name', s.agent_name, 'agent_since', s.agent_since, 'languages', s.languages, 'office_address', s.office_address,
    'takes_owners', s.takes_owners, 'portrait', s.portrait, 'logo', s.logo, 'theme', s.theme, 'instagram', s.instagram,
    'area_guides', coalesce((select jsonb_agg(jsonb_build_object('name', g.name, 'about', g.about) order by g.created_at, g.id) from public.site_areas g where g.tenant_id = s.tenant_id), '[]'),
    'questions', coalesce((select jsonb_agg(jsonb_build_object('question', q.question, 'answer', q.answer) order by q.created_at, q.id) from public.site_questions q where q.tenant_id = s.tenant_id), '[]'),
    -- Projects with a home on the website, and those the agency chose to show
    'projects', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'slug', p.slug, 'name', p.name, 'developer', d.name, 'property_type', p.property_type, 'status', p.status,
        'locality', a.name, 'city', p.city, 'latitude', p.latitude, 'longitude', p.longitude,
        'towers', p.total_towers, 'floors', p.total_floors, 'units', p.total_units, 'land_area', p.land_area_sqft,
        'possession_date', p.possession_date, 'rera_number', p.rera_number, 'description', p.description, 'highlights', p.highlights,
        'amenities', p.amenities, 'nearby', p.nearby,
        'photos', (select coalesce(jsonb_agg(jsonb_build_object('id', h.id, 'concept', h.kind = 'concept') order by h.position, h.created_at), '[]') from public.project_photos h where h.project_id = p.id),
        -- Sizes and prices only when the agency chose to show the project
        'configurations', case when p.on_website then coalesce((
          select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.configuration_name, 'bedrooms', c.bedrooms, 'bathrooms', c.bathrooms,
            'carpet_area', c.carpet_area_min, 'super_builtup_area', coalesce(c.super_builtup_area_min, c.builtup_area_min), 'price', c.price_min) order by c.bedrooms, c.price_min, c.id)
          from public.project_configurations c where c.project_id = p.id), '[]') else '[]' end) order by p.name, p.id)
      from public.projects p left join public.developers d on d.id = p.developer_id left join public.locations a on a.id = p.location_id
      where p.tenant_id = s.tenant_id and (private.project_shown(p)
        or exists (select 1 from private.site_listings(s.tenant_id) l join public.units u on u.id = l.unit_id where u.project_id = p.id))), '[]'),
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

create or replace function public.published_agencies() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('slug', s.slug, 'takes_owners', s.takes_owners,
    'area_guides', coalesce((select jsonb_agg(jsonb_build_object('name', g.name, 'about', left(g.about, 200)) order by g.created_at, g.id) from public.site_areas g where g.tenant_id = s.tenant_id), '[]'),
    'projects', coalesce((select jsonb_agg(p.slug order by p.slug) from public.projects p where p.tenant_id = s.tenant_id and private.project_shown(p)), '[]'),
    'homes', coalesce((select jsonb_agg(jsonb_build_object('id', h.id, 'project', h.project, 'locality', h.locality, 'listed_at', h.created_at)) from (
      select l.id, p.slug as project, a.name as locality, l.created_at
      from private.site_listings(s.tenant_id) l join public.units u on u.id = l.unit_id join public.projects p on p.id = u.project_id left join public.locations a on a.id = p.location_id
      order by l.is_featured desc, l.created_at desc limit 200) h), '[]')) order by s.slug), '[]')
  from public.agency_sites s join public.tenants t on t.id = s.tenant_id
  where s.is_published and t.is_active
$$;
