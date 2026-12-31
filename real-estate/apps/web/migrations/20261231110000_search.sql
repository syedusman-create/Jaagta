-- What search engines need: a list of every page on agencies' websites.

-- Only addresses and area names, and only of pages anyone can open. The same homes as agency_site() shows.
create function public.published_agencies() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('slug', s.slug, 'takes_owners', s.takes_owners,
    'area_guides', coalesce((select jsonb_agg(jsonb_build_object('name', g.name, 'about', left(g.about, 200)) order by g.created_at, g.id) from public.site_areas g where g.tenant_id = s.tenant_id), '[]'),
    'homes', coalesce((select jsonb_agg(jsonb_build_object('id', h.id, 'project', h.project, 'locality', h.locality, 'listed_at', h.created_at)) from (
      select l.id, p.slug as project, a.name as locality, l.created_at
      from private.site_listings(s.tenant_id) l join public.units u on u.id = l.unit_id join public.projects p on p.id = u.project_id left join public.locations a on a.id = p.location_id
      order by l.is_featured desc, l.created_at desc limit 200) h), '[]')) order by s.slug), '[]')
  from public.agency_sites s join public.tenants t on t.id = s.tenant_id
  where s.is_published and t.is_active
$$;
revoke execute on function public.published_agencies() from public;
grant execute on function public.published_agencies() to anon, authenticated;
