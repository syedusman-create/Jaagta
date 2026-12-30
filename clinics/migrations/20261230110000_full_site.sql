-- Jaagta Clinics: a full website for each practice: what it treats, common
-- questions, pictures, and each professional's story.

alter table public.practices
  add column tagline text check (length(tagline) <= 140),
  -- Parking, lift, landmark
  add column arrival text check (length(arrival) <= 400);
grant update (tagline, arrival) on public.practices to authenticated;

alter table public.professionals
  add column story text not null default '' check (length(story) <= 1500),
  -- One line each: years, work, place
  add column experience text[] not null default '{}' check (cardinality(experience) <= 12);
grant insert (story, experience), update (story, experience) on public.professionals to authenticated;

-- A problem the practice treats, with its own page
create table public.topics (
  id uuid primary key default gen_random_uuid(),
  practice_id uuid not null references public.practices(id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 60),
  name text not null check (length(trim(name)) between 1 and 60),
  summary text not null default '' check (length(summary) <= 200),
  about text not null default '' check (length(about) <= 2000),
  -- What happens at the visits, one step on each line
  steps text[] not null default '{}' check (cardinality(steps) <= 8),
  -- When not to wait for a visit
  urgent text not null default '' check (length(urgent) <= 600),
  -- Shown only after someone has read it and agreed with every word
  is_shown boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  unique (practice_id, slug)
);
create table public.questions (
  id uuid primary key default gen_random_uuid(),
  practice_id uuid not null references public.practices(id) on delete cascade,
  question text not null check (length(trim(question)) between 1 and 160),
  answer text not null check (length(trim(answer)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index questions_practice_idx on public.questions (practice_id, created_at);

-- Small pictures, already shrunk in the browser: a portrait, or the clinic
create table public.pictures (
  id uuid primary key default gen_random_uuid(),
  practice_id uuid not null references public.practices(id) on delete cascade,
  professional_id uuid,
  caption text not null default '' check (length(caption) <= 120),
  width integer not null check (width between 1 and 4000),
  height integer not null check (height between 1 and 4000),
  type text not null check (type in ('image/webp','image/jpeg')),
  -- Base64, at most about 300 KB
  data text not null check (length(data) <= 420000),
  created_at timestamptz not null default now(),
  foreign key (professional_id, practice_id) references public.professionals(id, practice_id) on delete cascade
);
create index pictures_practice_idx on public.pictures (practice_id, created_at);
create index pictures_professional_idx on public.pictures (professional_id);

do $$
declare t text;
begin
  foreach t in array array['topics','questions','pictures'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('create policy %I on public.%I for select to authenticated using (practice_id = (select public.my_practice()))', t || '_select', t);
    execute format('create policy %I on public.%I for all to authenticated using (practice_id = (select public.my_practice()) and (select public.my_role()) = ''owner'') with check (practice_id = (select public.my_practice()) and (select public.my_role()) = ''owner'')', t || '_change', t);
  end loop;
end $$;
grant select, insert, update, delete on public.topics, public.questions to authenticated;
grant select (id, practice_id, professional_id, caption, width, height, type, created_at), delete on public.pictures to authenticated;

create function public.add_picture(p_professional uuid, p_caption text, p_width integer, p_height integer, p_type text, p_data text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_practice uuid := public.my_practice(); v_id uuid;
begin
  if v_practice is null or public.my_role() <> 'owner' then raise exception 'Only an owner can do this.'; end if;
  perform 1 from public.practices where id = v_practice for update;
  if p_professional is not null then
    if not exists (select 1 from public.professionals where id = p_professional and practice_id = v_practice) then raise exception 'This person was not found.'; end if;
    delete from public.pictures where professional_id = p_professional;
  elsif (select count(*) from public.pictures where practice_id = v_practice and professional_id is null) >= 12 then
    raise exception 'You can add up to 12 pictures. Remove one first.';
  end if;
  insert into public.pictures (practice_id, professional_id, caption, width, height, type, data)
  values (v_practice, p_professional, coalesce(trim(p_caption), ''), p_width, p_height, p_type, p_data) returning id into v_id;
  return v_id;
end $$;

-- For everyone once the page is online, and for the team before that
create function public.picture(p_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('type', i.type, 'data', i.data, 'public', p.is_published)
  from public.pictures i join public.practices p on p.id = i.practice_id
  where i.id = p_id and p.is_active and (p.is_published or p.id = public.my_practice())
$$;

create or replace function public.practice_page(p_slug text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', p.name, 'slug', p.slug, 'tagline', p.tagline, 'about', p.about, 'phone', p.phone, 'clinic_address', p.clinic_address, 'arrival', p.arrival, 'home_areas', p.home_areas,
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

revoke execute on function public.add_picture(uuid, text, integer, integer, text, text), public.picture(uuid) from public, anon, authenticated;
grant execute on function public.add_picture(uuid, text, integer, integer, text, text), public.picture(uuid) to authenticated;
grant execute on function public.picture(uuid) to anon;
