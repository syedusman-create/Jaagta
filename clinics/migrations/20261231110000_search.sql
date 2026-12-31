-- What search engines need: the area and city of a clinic, and a list of every page.

alter table public.practices
  add column area text check (length(area) <= 80),
  add column city text check (length(city) <= 60);
grant update (area, city) on public.practices to authenticated;

-- The same function as before, with the area and the city
create or replace function public.practice_page(p_slug text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', p.name, 'slug', p.slug, 'tagline', p.tagline, 'about', p.about, 'phone', p.phone, 'clinic_address', p.clinic_address, 'area', p.area, 'city', p.city, 'arrival', p.arrival, 'home_areas', p.home_areas,
    'late_hours', p.late_hours,
    'topics', coalesce((select jsonb_agg(jsonb_build_object('slug', t.slug, 'name', t.name, 'summary', t.summary, 'about', t.about, 'steps', t.steps, 'urgent', t.urgent) order by t.position, t.created_at, t.id)
      from public.topics t where t.practice_id = p.id and t.is_shown), '[]'),
    'questions', coalesce((select jsonb_agg(jsonb_build_object('question', q.question, 'answer', q.answer) order by q.created_at, q.id) from public.questions q where q.practice_id = p.id), '[]'),
    'pictures', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'caption', i.caption, 'width', i.width, 'height', i.height) order by i.created_at, i.id)
      from public.pictures i where i.practice_id = p.id and i.professional_id is null), '[]'),
    'professionals', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'name', f.name, 'title', f.title, 'qualifications', f.qualifications,
        'registration', f.registration, 'practising_since', f.practising_since, 'languages', f.languages, 'treats', f.treats, 'story', f.story, 'experience', f.experience,
        'portrait', (select i.id from public.pictures i where i.professional_id = f.id order by i.created_at desc limit 1),
        'hours', (select coalesce(jsonb_agg(jsonb_build_object('weekday', h.weekday, 'place', h.place, 'starts', h.starts, 'ends', h.ends) order by h.weekday, h.starts), '[]') from public.hours h where h.professional_id = f.id))
        order by f.created_at, f.id)
      from public.professionals f where f.practice_id = p.id and f.is_active and exists (select 1 from public.hours h where h.professional_id = f.id)), '[]'),
    'services', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'about', s.about, 'minutes', s.minutes,
        'clinic_fee', s.clinic_fee, 'home_fee', s.home_fee, 'is_first_visit', s.is_first_visit) order by s.is_first_visit desc, s.created_at, s.id)
      from public.services s where s.practice_id = p.id and s.is_active), '[]'))
  from public.practices p where p.slug = lower(p_slug) and p.is_published and p.is_active
$$;

-- Every page that is online, for the list search engines read. Only addresses, and only of pages anyone can open.
create function public.published_practices() returns jsonb
language sql stable security definer set search_path = '' as $$
  with people as (
    select f.id, f.practice_id, f.created_at from public.professionals f where f.is_active and exists (select 1 from public.hours h where h.professional_id = f.id)
  )
  select coalesce(jsonb_agg(jsonb_build_object('slug', p.slug,
    'topics', coalesce((select jsonb_agg(t.slug order by t.position, t.created_at, t.id) from public.topics t where t.practice_id = p.id and t.is_shown), '[]'),
    'people', coalesce((select jsonb_agg(f.id order by f.created_at, f.id) from people f where f.practice_id = p.id), '[]')) order by p.created_at, p.id), '[]')
  from public.practices p where p.is_published and p.is_active and exists (select 1 from people f where f.practice_id = p.id)
$$;
revoke execute on function public.published_practices() from public;
grant execute on function public.published_practices() to anon, authenticated;
