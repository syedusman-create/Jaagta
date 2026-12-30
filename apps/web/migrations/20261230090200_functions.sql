-- Jaagta Clinics: joining, free times, booking, plans and visits.

-- Joining ------------------------------------------------------------------

create function public.practice_invite_details(p_code text) returns table (practice_name text)
language sql stable security definer set search_path = '' as $$
  select i.practice_name from public.practice_invites i where i.code = p_code and i.used_at is null and i.expires_at > now()
$$;
create function public.team_invite_details(p_code text) returns table (practice_name text, full_name text, role text)
language sql stable security definer set search_path = '' as $$
  select p.name, i.full_name, i.role from public.team_invites i join public.practices p on p.id = i.practice_id
  where i.code = p_code and i.used_at is null and i.expires_at > now() and p.is_active
$$;

create function public.create_practice(p_code text, p_name text, p_full_name text, p_phone text default null, p_treats_patients boolean default true)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user text := auth.uid(); v_invite uuid; v_practice uuid; v_slug text;
begin
  if v_user is null then raise exception 'Please sign in first.'; end if;
  if nullif(trim(p_name), '') is null or nullif(trim(p_full_name), '') is null then raise exception 'Enter your name and your clinic''s name.'; end if;
  if exists (select 1 from public.members where id = v_user) then raise exception 'You already belong to a clinic.'; end if;
  select i.id into v_invite from public.practice_invites i where i.code = p_code and i.used_at is null and i.expires_at > now() for update;
  if not found then raise exception 'This invite has expired or was already used. Ask Jaagta for a new one.'; end if;

  v_slug := coalesce(nullif(trim(both '-' from left(regexp_replace(lower(trim(p_name)), '[^a-z0-9]+', '-', 'g'), 40)), ''), 'clinic');
  if length(v_slug) < 3 or v_slug in ('dashboard','login','start','join','welcome','unauthorized','visits','api','icons')
    or exists (select 1 from public.practices where slug = v_slug) then
    v_slug := v_slug || '-' || left(replace(gen_random_uuid()::text, '-', ''), 5);
  end if;
  insert into public.practices (slug, name, phone) values (v_slug, trim(p_name), nullif(trim(p_phone), '')) returning id into v_practice;
  insert into public.members (id, practice_id, full_name, email, phone, role)
  select v_user, v_practice, trim(p_full_name), u.email, nullif(trim(p_phone), ''), 'owner' from auth."user" u where u.id = v_user;
  if p_treats_patients then
    insert into public.professionals (practice_id, member_id, name) values (v_practice, v_user, trim(p_full_name));
  end if;
  update public.practice_invites set used_at = now() where id = v_invite;
  return v_practice;
end $$;

create function public.accept_team_invite(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user text := auth.uid(); i public.team_invites%rowtype;
begin
  if v_user is null then raise exception 'Please sign in first.'; end if;
  if exists (select 1 from public.members where id = v_user) then raise exception 'You already belong to a clinic.'; end if;
  select t.* into i from public.team_invites t where t.code = p_code and t.used_at is null and t.expires_at > now() for update;
  if not found then raise exception 'This invite has expired or was already used. Ask for a new one.'; end if;
  insert into public.members (id, practice_id, full_name, email, role)
  select v_user, i.practice_id, i.full_name, u.email, i.role from auth."user" u where u.id = v_user;
  if i.role = 'professional' then
    insert into public.professionals (practice_id, member_id, name) values (i.practice_id, v_user, i.full_name);
  end if;
  update public.team_invites set used_at = now() where id = i.id;
  return i.practice_id;
end $$;

-- Times --------------------------------------------------------------------

create function private.at_india(p_day date, p_minute integer) returns timestamptz
language sql stable set search_path = '' as $$ select (p_day + make_interval(mins => p_minute)) at time zone 'Asia/Kolkata' $$;
create function private.india_day(p_at timestamptz) returns date
language sql stable set search_path = '' as $$ select (p_at at time zone 'Asia/Kolkata')::date $$;

-- Off that day, or another visit in the way, counting the travel around home visits
create function private.is_taken(p_professional uuid, p_start timestamptz, p_minutes integer, p_place text, p_except uuid default null) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.time_off o where o.professional_id = p_professional and private.india_day(p_start) between o.first_day and o.last_day)
    or exists (
      select 1 from public.visits v join public.practices p on p.id = v.practice_id,
        lateral (select make_interval(mins => case when p_place = 'home' or v.place = 'home' then p.travel_minutes else 0 end) as gap) g
      where v.professional_id = p_professional and v.status = 'booked' and v.id is distinct from p_except
        and v.starts_at < p_start + make_interval(mins => p_minutes) + g.gap
        and v.starts_at + make_interval(mins => v.minutes) + g.gap > p_start)
$$;

create function private.free_times(p_professional uuid, p_minutes integer, p_place text, p_from date, p_days integer, p_except uuid default null)
returns table (starts_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select distinct t.at from public.professionals f
  join public.practices p on p.id = f.practice_id
  cross join generate_series(0, least(greatest(p_days, 1), 31) - 1) d
  join public.hours h on h.professional_id = f.id and h.place = p_place and h.weekday = extract(isodow from p_from + d)
  cross join lateral generate_series(h.starts, h.ends - p_minutes, 30) m
  cross join lateral (select private.at_india(p_from + d, m) as at) t
  where f.id = p_professional and f.is_active
    and t.at >= now() + make_interval(hours => p.notice_hours) and t.at < now() + interval '120 days'
    and not private.is_taken(p_professional, t.at, p_minutes, p_place, p_except)
  order by 1
$$;

-- One change at a time for each professional, so two people can't take the same time
create function private.hold(p_professional uuid) returns void
language sql volatile set search_path = '' as $$ select pg_advisory_xact_lock(hashtextextended('visits' || p_professional::text, 0)) $$;

create function private.say_when(p_at timestamptz) returns text
language sql stable set search_path = '' as $$ select to_char(p_at at time zone 'Asia/Kolkata', 'FMDy FMDD Mon, FMHH12:MI am') $$;

-- The website --------------------------------------------------------------

create function public.practice_page(p_slug text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', p.name, 'slug', p.slug, 'about', p.about, 'phone', p.phone, 'clinic_address', p.clinic_address, 'home_areas', p.home_areas,
    'late_hours', p.late_hours,
    'professionals', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'name', f.name, 'title', f.title, 'qualifications', f.qualifications,
        'registration', f.registration, 'practising_since', f.practising_since, 'languages', f.languages, 'treats', f.treats,
        'hours', (select coalesce(jsonb_agg(jsonb_build_object('weekday', h.weekday, 'place', h.place, 'starts', h.starts, 'ends', h.ends) order by h.weekday, h.starts), '[]') from public.hours h where h.professional_id = f.id))
        order by f.created_at, f.id)
      from public.professionals f where f.practice_id = p.id and f.is_active and exists (select 1 from public.hours h where h.professional_id = f.id)), '[]'),
    'services', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'about', s.about, 'minutes', s.minutes,
        'clinic_fee', s.clinic_fee, 'home_fee', s.home_fee, 'is_first_visit', s.is_first_visit) order by s.is_first_visit desc, s.created_at, s.id)
      from public.services s where s.practice_id = p.id and s.is_active), '[]'))
  from public.practices p where p.slug = lower(p_slug) and p.is_published and p.is_active
$$;

create function private.first_visit(p_slug text, p_professional uuid, p_service uuid, p_place text)
returns table (practice_id uuid, name text, minutes integer, fee integer)
language sql stable security definer set search_path = '' as $$
  select p.id, s.name, s.minutes, case p_place when 'clinic' then s.clinic_fee when 'home' then s.home_fee end
  from public.practices p
  join public.services s on s.practice_id = p.id and s.id = p_service and s.is_active and s.is_first_visit
  join public.professionals f on f.practice_id = p.id and f.id = p_professional and f.is_active
  where p.slug = lower(p_slug) and p.is_published and p.is_active
    and case p_place when 'clinic' then s.clinic_fee when 'home' then s.home_fee end is not null
$$;

create function public.first_visit_times(p_slug text, p_professional uuid, p_service uuid, p_place text, p_from date, p_days integer default 14)
returns table (starts_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select t.starts_at from private.first_visit(p_slug, p_professional, p_service, p_place) s,
    lateral private.free_times(p_professional, s.minutes, p_place, p_from, p_days) t
$$;

-- Always adds a new patient, even when the phone number is known: the person booking has
-- not proved who they are, so they must not reach someone's earlier visits. The team can
-- join the two afterwards. Gives back the link to the new patient's page.
create function public.book_first_visit(p_slug text, p_professional uuid, p_service uuid, p_place text, p_starts_at timestamptz,
  p_name text, p_phone text, p_reason text default null, p_area text default null, p_address text default null, p_home_notes text default null, p_consent boolean default false)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  s record; v_patient uuid; v_link text; v_recent integer; v_same integer;
  v_name text := trim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g');
begin
  select * into s from private.first_visit(p_slug, p_professional, p_service, p_place);
  if not found then raise exception 'This visit can''t be booked here any more. Please go back and choose again.'; end if;
  if length(v_name) not between 2 and 80 then raise exception 'Please enter your name.'; end if;
  if v_phone !~ '^\+?[0-9]{10,15}$' then raise exception 'Please enter a phone number with at least 10 digits.'; end if;
  if length(p_reason) > 600 then raise exception 'Please keep the reason under 600 characters.'; end if;
  if p_consent is not true then raise exception 'Please agree to the clinic keeping your details, so that they can treat you.'; end if;
  if p_place = 'home' then
    if length(trim(coalesce(p_address, ''))) not between 8 and 400 then raise exception 'Please enter the full address for the home visit.'; end if;
    if not exists (select 1 from public.practices p where p.id = s.practice_id and p_area = any (p.home_areas)) then
      raise exception 'Please choose an area from the list.';
    end if;
  end if;

  perform pg_advisory_xact_lock(hashtextextended('booking' || s.practice_id::text, 0));
  perform private.hold(p_professional);
  select count(*), count(*) filter (where right(p.phone, 10) = right(v_phone, 10) and v.created_at > now() - interval '1 day') into v_recent, v_same
  from public.visits v join public.patients p on p.id = v.patient_id
  where v.practice_id = s.practice_id and v.booked_online and v.created_at > now() - interval '1 day'
    and (v.created_at > now() - interval '1 hour' or right(p.phone, 10) = right(v_phone, 10));
  if v_recent >= 40 or v_same >= 3 then raise exception 'Too many bookings just now. Please call instead.'; end if;
  if not exists (select 1 from private.free_times(p_professional, s.minutes, p_place, private.india_day(p_starts_at), 1) t where t.starts_at = p_starts_at) then
    raise exception 'That time has just gone. Please choose another one.';
  end if;

  insert into public.patients (practice_id, name, phone, area, address, home_notes, consent_at)
  values (s.practice_id, v_name, v_phone, case when p_place = 'home' then p_area end, case when p_place = 'home' then trim(p_address) end,
    case when p_place = 'home' then nullif(trim(left(p_home_notes, 300)), '') end, now())
  returning id, link into v_patient, v_link;
  insert into public.visits (practice_id, patient_id, professional_id, title, reason, place, minutes, fee, starts_at, booked_online)
  values (s.practice_id, v_patient, p_professional, s.name, nullif(trim(p_reason), ''), p_place, s.minutes, s.fee, p_starts_at, true);
  insert into public.updates (practice_id, patient_id, kind, detail) values (s.practice_id, v_patient, 'booked', s.name || ', ' || private.say_when(p_starts_at));
  return v_link;
end $$;

-- Plans --------------------------------------------------------------------

create function private.plan_days(p_weekdays integer[], p_every integer, p_first date, p_visits integer)
returns table (number integer, day date)
language sql immutable set search_path = '' as $$
  select (row_number() over (order by d))::integer, p_first + d from generate_series(0, 60 * 12 * 7) d
  where extract(isodow from p_first + d)::integer = any (p_weekdays)
    and ((p_first + d - (p_first - extract(isodow from p_first)::integer + 1)) / 7) % p_every = 0
  order by d limit p_visits
$$;

-- Each visit of a plan, and whether its time is free right now
create function private.plan_times(p_professional uuid, p_place text, p_minutes integer, p_weekdays integer[], p_every integer, p_starts integer, p_first date, p_visits integer)
returns table (number integer, starts_at timestamptz, is_free boolean)
language sql stable security definer set search_path = '' as $$
  select d.number, t.at, t.at > now() and not private.is_taken(p_professional, t.at, p_minutes, p_place)
  from private.plan_days(p_weekdays, p_every, p_first, p_visits) d, lateral (select private.at_india(d.day, p_starts) as at) t
  order by 1
$$;

create function private.weekdays(p text) returns integer[]
language sql immutable set search_path = '' as $$ select coalesce(array_agg(distinct x::integer order by x::integer), '{}') from unnest(string_to_array(p, ',')) x where x ~ '^[1-7]$' $$;

create function public.plan_preview(p_professional uuid, p_place text, p_minutes integer, p_weekdays text, p_every integer, p_starts integer, p_first date, p_visits integer)
returns table (number integer, starts_at timestamptz, is_free boolean)
language sql stable security definer set search_path = '' as $$
  select t.* from private.plan_times(p_professional, p_place, p_minutes, private.weekdays(p_weekdays), greatest(p_every, 1), p_starts, p_first, least(p_visits, 60)) t
  where exists (select 1 from public.professionals f where f.id = p_professional and f.practice_id = (select public.my_practice()))
$$;

-- Books every visit of a plan. A visit whose time is taken waits for the patient to pick one.
create function private.place_plan(p_plan uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare l public.plans%rowtype;
begin
  select * into l from public.plans where id = p_plan;
  perform private.hold(l.professional_id);
  insert into public.visits (practice_id, patient_id, professional_id, plan_id, number, title, place, minutes, fee, starts_at, status)
  select l.practice_id, l.patient_id, l.professional_id, l.id, t.number, l.title, l.place, l.minutes, l.fee,
    case when t.is_free then t.starts_at end, case when t.is_free then 'booked' else 'unplaced' end
  from private.plan_times(l.professional_id, l.place, l.minutes, l.weekdays, l.every_weeks, l.starts, l.first_day, l.visits) t;
  update public.plans set status = 'accepted', accepted_at = now() where id = p_plan;
end $$;

-- Whether the signed-in person may arrange this professional's visits
create function private.check_may_arrange(p_professional uuid) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v_practice uuid := public.my_practice();
begin
  if v_practice is null or not exists (select 1 from public.professionals f where f.id = p_professional and f.practice_id = v_practice)
    or (public.my_role() = 'professional' and p_professional is distinct from public.my_professional()) then
    raise exception 'You can''t arrange visits for this person.';
  end if;
  return v_practice;
end $$;

-- p_replaces: an earlier plan this one takes the place of, that the patient has not accepted
create function public.send_plan(p_patient uuid, p_professional uuid, p_title text, p_goal text, p_place text, p_minutes integer, p_fee integer, p_visits integer,
  p_weekdays text, p_every integer, p_starts integer, p_first date, p_pay text, p_agreed boolean default false, p_replaces uuid default null)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_practice uuid := private.check_may_arrange(p_professional); v_plan uuid;
begin
  if public.my_role() = 'reception' then raise exception 'Only the professional can make a treatment plan.'; end if;
  if not public.can_see_patient(p_patient) then raise exception 'This patient was not found.'; end if;
  if cardinality(private.weekdays(p_weekdays)) = 0 then raise exception 'Choose at least one day of the week.'; end if;
  if p_first < private.india_day(now()) then raise exception 'The first visit can''t be in the past.'; end if;
  if p_replaces is not null then
    update public.plans set status = 'withdrawn', closed_at = now() where id = p_replaces and patient_id = p_patient and status in ('sent','changes');
    if not found then raise exception 'The patient has already accepted the earlier plan. Reload the page.'; end if;
  end if;
  insert into public.plans (practice_id, patient_id, professional_id, title, goal, place, minutes, fee, visits, weekdays, every_weeks, starts, first_day, pay)
  values (v_practice, p_patient, p_professional, trim(p_title), coalesce(trim(p_goal), ''), p_place, p_minutes, p_fee, p_visits, private.weekdays(p_weekdays), p_every, p_starts, p_first, p_pay)
  returning id into v_plan;
  if p_agreed then perform private.place_plan(v_plan); end if;
  return v_plan;
end $$;

-- Ends a plan. Visits still to come are cancelled and not charged.
create function public.close_plan(p_plan uuid, p_advice text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare l public.plans%rowtype;
begin
  select * into l from public.plans where id = p_plan and practice_id = public.my_practice() for update;
  if not found then raise exception 'This plan was not found.'; end if;
  perform private.check_may_arrange(l.professional_id);
  if public.my_role() = 'reception' then raise exception 'Only the professional can end a plan.'; end if;
  if l.status in ('closed','withdrawn') then raise exception 'This plan has already ended.'; end if;
  update public.visits set status = 'cancelled' where plan_id = p_plan and status in ('booked','unplaced') and started_at is null;
  update public.plans set status = case when l.status = 'accepted' then 'closed' else 'withdrawn' end, closing_advice = nullif(trim(p_advice), ''), closed_at = now() where id = p_plan;
end $$;

-- Visits, for the team ----------------------------------------------------

create function private.my_visit(p_visit uuid) returns public.visits
language plpgsql security definer set search_path = '' as $$
declare v public.visits%rowtype;
begin
  select * into v from public.visits where id = p_visit and practice_id = public.my_practice() for update;
  if not found then raise exception 'This visit was not found.'; end if;
  perform private.check_may_arrange(v.professional_id);
  return v;
end $$;

-- The team may book outside opening hours, but not on top of another visit
create function private.check_free(p_professional uuid, p_starts_at timestamptz, p_minutes integer, p_place text, p_except uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_starts_at is null or p_starts_at < now() - interval '1 day' then raise exception 'Choose a day and time that is still to come.'; end if;
  if private.is_taken(p_professional, p_starts_at, p_minutes, p_place, p_except) then
    raise exception '% is taken, is too close to a home visit, or is a day off.', private.say_when(p_starts_at);
  end if;
end $$;

create function public.book_visit(p_patient uuid, p_professional uuid, p_service uuid, p_place text, p_starts_at timestamptz, p_reason text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_practice uuid := private.check_may_arrange(p_professional); s public.services%rowtype; v_fee integer; v_visit uuid;
begin
  if not public.can_see_patient(p_patient) then raise exception 'This patient was not found.'; end if;
  select * into s from public.services where id = p_service and practice_id = v_practice and is_active;
  v_fee := case p_place when 'clinic' then s.clinic_fee when 'home' then s.home_fee end;
  if v_fee is null then raise exception 'This service has no price for that place. Set it in Settings.'; end if;
  perform private.hold(p_professional);
  perform private.check_free(p_professional, p_starts_at, s.minutes, p_place);
  insert into public.visits (practice_id, patient_id, professional_id, title, reason, place, minutes, fee, starts_at)
  values (v_practice, p_patient, p_professional, s.name, nullif(trim(p_reason), ''), p_place, s.minutes, v_fee, p_starts_at) returning id into v_visit;
  return v_visit;
end $$;

-- After a move, visit 1 is again the first one to happen
create function private.renumber(p_plan uuid) returns void
language sql volatile security definer set search_path = '' as $$
  update public.visits v set number = n.n from (
    select id, row_number() over (order by starts_at nulls last, number)::integer as n from public.visits where plan_id = p_plan
  ) n where v.id = n.id and v.number is distinct from n.n
$$;

create function public.move_visit(p_visit uuid, p_starts_at timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.visits := private.my_visit(p_visit);
begin
  if v.status not in ('booked','unplaced','missed') or v.started_at is not null then raise exception 'This visit can''t be moved any more.'; end if;
  perform private.hold(v.professional_id);
  perform private.check_free(v.professional_id, p_starts_at, v.minutes, v.place, v.id);
  update public.visits set starts_at = p_starts_at, status = 'booked' where id = p_visit;
  perform private.renumber(v.plan_id);
end $$;

-- p_ask: the patient still needs this visit and picks a new time on their page
create function public.cancel_visit(p_visit uuid, p_ask boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.visits := private.my_visit(p_visit);
begin
  if v.status not in ('booked','unplaced') or v.started_at is not null then raise exception 'This visit can''t be cancelled any more.'; end if;
  update public.visits set status = case when p_ask then 'unplaced' else 'cancelled' end, starts_at = case when p_ask then null else starts_at end where id = p_visit;
end $$;

create function public.start_visit(p_visit uuid, p_code text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.visits := private.my_visit(p_visit);
begin
  if v.status <> 'booked' then raise exception 'This visit can''t be started.'; end if;
  if private.india_day(v.starts_at) > private.india_day(now()) then raise exception 'This visit is on another day. Move it to today first.'; end if;
  if nullif(trim(p_code), '') is not null and trim(p_code) <> v.code then raise exception 'That code does not match. Check it on the patient''s page.'; end if;
  update public.visits set started_at = coalesce(started_at, now()), code_matched = nullif(trim(p_code), '') is not null where id = p_visit;
end $$;

create function public.finish_visit(p_visit uuid, p_note text, p_advice text, p_score integer default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.visits := private.my_visit(p_visit);
begin
  if public.my_role() = 'reception' then raise exception 'Only the professional can write visit notes.'; end if;
  if v.status not in ('booked','done') or private.india_day(v.starts_at) > private.india_day(now()) then raise exception 'This visit can''t be finished yet.'; end if;
  insert into public.visit_notes (visit_id, practice_id, note, advice, score, written_by)
  values (p_visit, v.practice_id, coalesce(trim(p_note), ''), coalesce(trim(p_advice), ''), p_score, auth.uid())
  on conflict (visit_id) do update set note = excluded.note, advice = excluded.advice, score = excluded.score, written_by = excluded.written_by, written_at = now();
  update public.visits set status = 'done', started_at = coalesce(started_at, now()) where id = p_visit;
end $$;

create function public.miss_visit(p_visit uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.visits := private.my_visit(p_visit);
begin
  if v.status <> 'booked' or v.starts_at > now() then raise exception 'This visit has not started yet.'; end if;
  update public.visits set status = 'missed' where id = p_visit;
end $$;

-- p_by null takes the payment back
create function public.set_paid(p_visit uuid, p_by text) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.visits := private.my_visit(p_visit);
begin
  update public.visits set paid_at = case when p_by is not null then coalesce(paid_at, now()) end, paid_by = p_by where id = p_visit;
end $$;
create function public.set_plan_paid(p_plan uuid, p_by text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_professional uuid;
begin
  select professional_id into v_professional from public.plans where id = p_plan and practice_id = public.my_practice() and status = 'accepted';
  if not found then raise exception 'This plan was not found.'; end if;
  perform private.check_may_arrange(v_professional);
  update public.visits set paid_at = now(), paid_by = p_by where plan_id = p_plan and paid_at is null and status <> 'cancelled';
end $$;

-- Patients, for the team --------------------------------------------------

-- Two records of one person: the visits and plans move to p_keep, and the other record goes,
-- with its link, because whoever made it had not proved who they are.
create function public.join_patients(p_keep uuid, p_drop uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare k public.patients%rowtype; d public.patients%rowtype;
begin
  perform 1 from public.patients where id in (p_keep, p_drop) order by id for update;
  select * into k from public.patients where id = p_keep and practice_id = public.my_practice();
  select * into d from public.patients where id = p_drop and practice_id = public.my_practice();
  if k.id is null or d.id is null or k.id = d.id or not public.can_see_patient(p_keep) or not public.can_see_patient(p_drop) then raise exception 'These patients were not found.'; end if;
  if right(k.phone, 10) <> right(d.phone, 10) then raise exception 'Only records with the same phone number can be joined.'; end if;
  update public.visits set patient_id = p_keep where patient_id = p_drop;
  update public.plans set patient_id = p_keep where patient_id = p_drop;
  update public.updates set patient_id = p_keep where patient_id = p_drop;
  update public.patients set address = coalesce(address, d.address), area = coalesce(area, d.area), home_notes = coalesce(home_notes, d.home_notes), consent_at = coalesce(consent_at, d.consent_at) where id = p_keep;
  delete from public.patients where id = p_drop;
end $$;

-- For a link that reached the wrong person: the old one stops working at once
create function public.new_patient_link(p_patient uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_see_patient(p_patient) then raise exception 'This patient was not found.'; end if;
  update public.patients set link = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') where id = p_patient;
end $$;

create function public.publish_practice(p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.practices%rowtype;
begin
  select * into p from public.practices where id = public.my_practice() for update;
  if p.id is null or public.my_role() <> 'owner' then raise exception 'Only an owner can do this.'; end if;
  if p_on then
    if p.phone is null then raise exception 'Add a phone number first.'; end if;
    if not exists (select 1 from public.professionals f where f.practice_id = p.id and f.is_active and f.title <> '' and f.qualifications <> '' and f.registration <> ''
      and exists (select 1 from public.hours h where h.professional_id = f.id)) then
      raise exception 'Add a professional''s title, qualifications, registration number and working hours first.';
    end if;
    if exists (select 1 from public.professionals f where f.practice_id = p.id and f.is_active and (f.title = '' or f.qualifications = '' or f.registration = '') and exists (select 1 from public.hours h where h.professional_id = f.id)) then
      raise exception 'Every professional with working hours needs a title, qualifications and a registration number.';
    end if;
    if not exists (select 1 from public.services s where s.practice_id = p.id and s.is_active and s.is_first_visit) then raise exception 'Add a service that new patients can book first.'; end if;
    if p.clinic_address is null and exists (select 1 from public.services s where s.practice_id = p.id and s.is_active and s.clinic_fee is not null) then raise exception 'Add the clinic''s address first.'; end if;
    if cardinality(p.home_areas) = 0 and exists (select 1 from public.services s where s.practice_id = p.id and s.is_active and s.home_fee is not null) then raise exception 'Add the areas you visit first.'; end if;
  end if;
  update public.practices set is_published = p_on where id = p.id;
end $$;

-- The patient's own page --------------------------------------------------

create function private.linked_patient(p_link text) returns public.patients
language plpgsql stable security definer set search_path = '' as $$
declare v public.patients%rowtype;
begin
  select t.* into v from public.patients t join public.practices p on p.id = t.practice_id where t.link = p_link and p.is_active;
  if not found then raise exception 'This link no longer works. Ask the clinic for a new one.'; end if;
  return v;
end $$;

create function public.patient_page(p_link text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', t.name,
    'practice', jsonb_build_object('name', p.name, 'slug', case when p.is_published then p.slug end, 'phone', p.phone, 'clinic_address', p.clinic_address, 'upi_id', p.upi_id, 'late_hours', p.late_hours),
    'visits', coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'plan_id', v.plan_id, 'number', v.number, 'title', v.title, 'place', v.place, 'minutes', v.minutes, 'fee', v.fee,
        'starts_at', v.starts_at, 'status', v.status, 'paid', v.paid_at is not null, 'started', v.started_at is not null, 'professional', f.name, 'advice', nullif(n.advice, ''), 'score', n.score,
        'code', case when v.place = 'home' and v.status = 'booked' then v.code end) order by v.starts_at nulls first, v.number)
      from public.visits v join public.professionals f on f.id = v.professional_id left join public.visit_notes n on n.visit_id = v.id where v.patient_id = t.id), '[]'),
    'plans', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'title', l.title, 'goal', l.goal, 'place', l.place, 'minutes', l.minutes, 'fee', l.fee, 'visits', l.visits, 'pay', l.pay,
        'status', l.status, 'patient_message', l.patient_message, 'closing_advice', l.closing_advice, 'professional', f.name,
        'times', case when l.status = 'sent' then (select jsonb_agg(jsonb_build_object('number', x.number, 'starts_at', x.starts_at, 'is_free', x.is_free) order by x.number)
          from private.plan_times(l.professional_id, l.place, l.minutes, l.weekdays, l.every_weeks, l.starts, l.first_day, l.visits) x) end) order by l.created_at desc)
      from public.plans l join public.professionals f on f.id = l.professional_id where l.patient_id = t.id and l.status <> 'withdrawn'), '[]'))
  from public.patients t join public.practices p on p.id = t.practice_id where t.link = p_link and p.is_active
$$;

create function public.patient_accept_plan(p_link text, p_plan uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.patients := private.linked_patient(p_link); l public.plans%rowtype;
begin
  select * into l from public.plans where id = p_plan and patient_id = t.id for update;
  if not found or l.status <> 'sent' then raise exception 'This plan has changed. Please reload the page.'; end if;
  perform private.place_plan(p_plan);
  insert into public.updates (practice_id, patient_id, kind, detail) values (t.practice_id, t.id, 'accepted', l.title || ', ' || l.visits || case when l.visits = 1 then ' visit' else ' visits' end);
end $$;

create function public.patient_ask_change(p_link text, p_plan uuid, p_message text) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.patients := private.linked_patient(p_link);
begin
  if length(trim(coalesce(p_message, ''))) not between 2 and 600 then raise exception 'Please write what you would like to change.'; end if;
  update public.plans set status = 'changes', patient_message = trim(p_message) where id = p_plan and patient_id = t.id and status = 'sent';
  if not found then raise exception 'This plan has changed. Please reload the page.'; end if;
  insert into public.updates (practice_id, patient_id, kind, detail) values (t.practice_id, t.id, 'changes', trim(p_message));
end $$;

create function public.patient_times(p_link text, p_visit uuid, p_from date, p_days integer default 14) returns table (starts_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select f.starts_at from public.patients t join public.practices p on p.id = t.practice_id and p.is_active
  join public.visits v on v.patient_id = t.id and v.id = p_visit and v.status in ('booked','unplaced'),
    lateral private.free_times(v.professional_id, v.minutes, v.place, p_from, p_days, v.id) f
  where t.link = p_link and f.starts_at is distinct from v.starts_at
$$;

create function public.patient_move_visit(p_link text, p_visit uuid, p_starts_at timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.patients := private.linked_patient(p_link); v public.visits%rowtype; v_late integer;
begin
  select * into v from public.visits where id = p_visit and patient_id = t.id for update;
  if not found or v.status not in ('booked','unplaced') or v.started_at is not null then raise exception 'This visit can''t be moved any more.'; end if;
  select late_hours into v_late from public.practices where id = t.practice_id;
  if v.status = 'booked' and v.starts_at < now() + make_interval(hours => v_late) then raise exception 'It is too close to the visit to move it here. Please call.'; end if;
  perform private.hold(v.professional_id);
  if not exists (select 1 from private.free_times(v.professional_id, v.minutes, v.place, private.india_day(p_starts_at), 1, v.id) f where f.starts_at = p_starts_at) then
    raise exception 'That time has just gone. Please choose another one.';
  end if;
  update public.visits set starts_at = p_starts_at, status = 'booked' where id = p_visit;
  perform private.renumber(v.plan_id);
  insert into public.updates (practice_id, patient_id, kind, detail) values (t.practice_id, t.id, 'moved',
    concat_ws(' to ', coalesce(private.say_when(v.starts_at), v.title), private.say_when(p_starts_at)));
end $$;

-- Late, it counts as a used visit
create function public.patient_cancel_visit(p_link text, p_visit uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.patients := private.linked_patient(p_link); v public.visits%rowtype; v_late boolean;
begin
  select * into v from public.visits where id = p_visit and patient_id = t.id for update;
  if not found or v.status not in ('booked','unplaced') or v.started_at is not null or v.starts_at < now() then raise exception 'This visit can''t be cancelled any more.'; end if;
  select v.status = 'booked' and v.starts_at < now() + make_interval(hours => late_hours) into v_late from public.practices where id = t.practice_id;
  update public.visits set status = case when v_late then 'late' else 'cancelled' end where id = p_visit;
  insert into public.updates (practice_id, patient_id, kind, detail) values (t.practice_id, t.id, case when v_late then 'late' else 'cancelled' end, concat_ws(', ', v.title, private.say_when(v.starts_at)));
end $$;

-- Functions can be run by everyone unless that is taken away
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, n.nspname, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public','private') and p.proname not in ('my_practice','my_role','my_professional','is_platform_admin','can_see_patient') loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
    if f.nspname = 'public' then
      execute format('grant execute on function %s to authenticated', f.sig);
      if f.proname in ('practice_invite_details','team_invite_details','practice_page','first_visit_times','book_first_visit') or f.proname like 'patient\_%' then
        execute format('grant execute on function %s to anon', f.sig);
      end if;
    end if;
  end loop;
end $$;
