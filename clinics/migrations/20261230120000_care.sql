-- Jaagta Clinics: what happens around the visits. Reminders, moving the rest of
-- a plan, exercises at home, health background, receipts and alerts.

-- Reminders: sent by hand on WhatsApp, and remembered here ------------------
alter table public.visits add column reminded_at timestamptz;
grant select (reminded_at) on public.visits to authenticated;
create function private.forget_reminder() returns trigger
language plpgsql set search_path = '' as $$ begin new.reminded_at := null; return new; end $$;
create trigger forget_reminder before update of starts_at on public.visits for each row when (new.starts_at is distinct from old.starts_at) execute function private.forget_reminder();
create function public.mark_reminded(p_visit uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.visits := private.my_visit(p_visit);
begin
  update public.visits set reminded_at = now() where id = v.id;
end $$;

-- Receipts: numbered in order within a practice, when a visit is first paid --
alter table public.practices add column last_receipt integer not null default 0;
alter table public.visits add column receipt integer;
create unique index visits_receipt_idx on public.visits (practice_id, receipt);
grant select (receipt) on public.visits to authenticated;
create function private.number_receipt() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.practices set last_receipt = last_receipt + 1 where id = new.practice_id returning last_receipt into new.receipt;
  return new;
end $$;
create trigger number_receipt before update of paid_at on public.visits for each row
  when (new.paid_at is not null and new.receipt is null and new.fee > 0) execute function private.number_receipt();

-- Moves every visit of a plan that is still to come to new days and times.
-- Gives back how many need another time because theirs is taken.
create function public.move_plan(p_plan uuid, p_weekdays text, p_every integer, p_starts integer, p_first date) returns integer
language plpgsql security definer set search_path = '' as $$
declare l public.plans%rowtype; v_days integer[] := private.weekdays(p_weekdays); v_ids uuid[]; v_waiting integer;
begin
  select * into l from public.plans where id = p_plan and practice_id = public.my_practice() for update;
  if not found or l.status <> 'accepted' then raise exception 'This plan was not found.'; end if;
  perform private.check_may_arrange(l.professional_id);
  if cardinality(v_days) = 0 then raise exception 'Choose at least one day of the week.'; end if;
  if p_first is null or p_first < private.india_day(now()) then raise exception 'The first visit can''t be in the past.'; end if;
  if p_starts is null or p_starts not between 0 and 1439 or p_every is null or p_every not between 1 and 12 then raise exception 'Check the time and how often.'; end if;
  perform private.hold(l.professional_id);
  select array_agg(id order by starts_at nulls last, number) into v_ids from (
    select v.id, v.starts_at, v.number from public.visits v
    where v.plan_id = p_plan and v.started_at is null and (v.status = 'unplaced' or (v.status = 'booked' and v.starts_at > now())) for update) x;
  if v_ids is null then raise exception 'No visits of this plan are left to move.'; end if;
  -- Out of the way first, so that they don't block each other
  update public.visits set status = 'unplaced', starts_at = null where id = any (v_ids);
  update public.visits v set starts_at = t.starts_at, status = 'booked'
  from private.plan_times(l.professional_id, l.place, l.minutes, v_days, p_every, p_starts, p_first, cardinality(v_ids)) t
  where v.id = v_ids[t.number] and t.is_free;
  update public.plans set weekdays = v_days, every_weeks = p_every, starts = p_starts where id = p_plan;
  perform private.renumber(p_plan);
  select count(*) into v_waiting from public.visits where id = any (v_ids) and status = 'unplaced';
  return v_waiting;
end $$;

-- Health background: the patient tells it once, only the people who treat read it
create table public.health (
  patient_id uuid primary key,
  practice_id uuid not null,
  conditions text not null default '' check (length(conditions) <= 1000),
  medicines text not null default '' check (length(medicines) <= 1000),
  allergies text not null default '' check (length(allergies) <= 600),
  other text not null default '' check (length(other) <= 1000),
  contact text not null default '' check (length(contact) <= 160),
  from_patient boolean not null default false,
  updated_at timestamptz not null default now(),
  foreign key (patient_id, practice_id) references public.patients(id, practice_id) on delete cascade
);
create index health_practice_idx on public.health (practice_id);

-- Exercises, or anything else to do at home between visits
create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  practice_id uuid not null,
  patient_id uuid not null,
  name text not null check (length(trim(name)) between 1 and 100),
  how text not null default '' check (length(how) <= 800),
  often text not null default '' check (length(often) <= 80),
  video text check (video ~ '^https://' and length(video) <= 300),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (id, practice_id),
  foreign key (patient_id, practice_id) references public.patients(id, practice_id) on delete cascade
);
create index exercises_patient_idx on public.exercises (patient_id);
create table public.exercise_days (
  exercise_id uuid not null,
  practice_id uuid not null,
  day date not null,
  primary key (exercise_id, day),
  foreign key (exercise_id, practice_id) references public.exercises(id, practice_id) on delete cascade
);

do $$
declare t text;
begin
  foreach t in array array['health','exercises','exercise_days'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
create policy health_all on public.health for all to authenticated
  using (practice_id = (select public.my_practice()) and (select public.my_role()) in ('owner','professional') and public.can_see_patient(patient_id))
  with check (practice_id = (select public.my_practice()) and (select public.my_role()) in ('owner','professional') and public.can_see_patient(patient_id));
grant select on public.health to authenticated;
create policy exercises_all on public.exercises for all to authenticated
  using (practice_id = (select public.my_practice()) and (select public.my_role()) in ('owner','professional') and public.can_see_patient(patient_id))
  with check (practice_id = (select public.my_practice()) and (select public.my_role()) in ('owner','professional') and public.can_see_patient(patient_id));
grant select, insert (practice_id, patient_id, name, how, often, video), update (name, how, often, video, is_active) on public.exercises to authenticated;
create policy exercise_days_select on public.exercise_days for select to authenticated
  using (practice_id = (select public.my_practice()) and exercise_id in (select e.id from public.exercises e));
grant select on public.exercise_days to authenticated;

create function private.write_health(p_patient public.patients, p_conditions text, p_medicines text, p_allergies text, p_other text, p_contact text, p_from_patient boolean) returns void
language sql volatile security definer set search_path = '' as $$
  insert into public.health (patient_id, practice_id, conditions, medicines, allergies, other, contact, from_patient)
  values ((p_patient).id, (p_patient).practice_id, coalesce(trim(p_conditions), ''), coalesce(trim(p_medicines), ''), coalesce(trim(p_allergies), ''), coalesce(trim(p_other), ''), coalesce(trim(p_contact), ''), p_from_patient)
  on conflict (patient_id) do update set conditions = excluded.conditions, medicines = excluded.medicines, allergies = excluded.allergies, other = excluded.other,
    contact = excluded.contact, from_patient = excluded.from_patient, updated_at = now()
$$;
create function public.save_health(p_patient uuid, p_conditions text, p_medicines text, p_allergies text, p_other text, p_contact text) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.patients%rowtype;
begin
  if public.my_role() not in ('owner','professional') or not public.can_see_patient(p_patient) then raise exception 'You can''t change this.'; end if;
  select * into t from public.patients where id = p_patient;
  perform private.write_health(t, p_conditions, p_medicines, p_allergies, p_other, p_contact, false);
end $$;

alter table public.updates drop constraint updates_kind_check;
alter table public.updates add constraint updates_kind_check check (kind in ('booked','accepted','changes','moved','cancelled','late','health'));

-- Once only: afterwards the clinic keeps it, so that a link can't change the record
create function public.patient_save_health(p_link text, p_conditions text, p_medicines text, p_allergies text, p_other text, p_contact text) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.patients := private.linked_patient(p_link);
begin
  perform 1 from public.patients where id = t.id for update;
  if exists (select 1 from public.health h where h.patient_id = t.id) then raise exception 'The clinic already has your health details. Tell them about a change at your visit.'; end if;
  perform private.write_health(t, p_conditions, p_medicines, p_allergies, p_other, p_contact, true);
  insert into public.updates (practice_id, patient_id, kind, detail) values (t.practice_id, t.id, 'health', 'Read it before the visit');
end $$;

create function public.patient_did_exercise(p_link text, p_exercise uuid, p_done boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.patients := private.linked_patient(p_link); v_day date := private.india_day(now());
begin
  if not exists (select 1 from public.exercises e where e.id = p_exercise and e.patient_id = t.id and e.is_active) then raise exception 'This exercise has changed. Please reload the page.'; end if;
  if p_done then insert into public.exercise_days (exercise_id, practice_id, day) values (p_exercise, t.practice_id, v_day) on conflict do nothing;
  else delete from public.exercise_days where exercise_id = p_exercise and day = v_day; end if;
end $$;

create or replace function public.patient_page(p_link text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', t.name,
    'practice', jsonb_build_object('name', p.name, 'slug', case when p.is_published then p.slug end, 'phone', p.phone, 'clinic_address', p.clinic_address, 'arrival', p.arrival, 'upi_id', p.upi_id, 'late_hours', p.late_hours),
    -- Only whether it is there: the link must not open the answers
    'has_health', exists (select 1 from public.health h where h.patient_id = t.id),
    'exercises', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'name', e.name, 'how', e.how, 'often', e.often, 'video', e.video,
        'days', (select coalesce(jsonb_agg(d.day order by d.day), '[]') from public.exercise_days d where d.exercise_id = e.id and d.day > private.india_day(now()) - 7)) order by e.created_at, e.id)
      from public.exercises e where e.patient_id = t.id and e.is_active), '[]'),
    'visits', coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'plan_id', v.plan_id, 'number', v.number, 'title', v.title, 'place', v.place, 'minutes', v.minutes, 'fee', v.fee,
        'starts_at', v.starts_at, 'status', v.status, 'paid', v.paid_at is not null, 'paid_at', v.paid_at, 'paid_by', v.paid_by, 'receipt', case when v.paid_at is not null then v.receipt end,
        'started', v.started_at is not null, 'professional', f.name, 'professional_title', f.title, 'registration', f.registration, 'advice', nullif(n.advice, ''), 'score', n.score,
        'code', case when v.place = 'home' and v.status = 'booked' then v.code end) order by v.starts_at nulls first, v.number)
      from public.visits v join public.professionals f on f.id = v.professional_id left join public.visit_notes n on n.visit_id = v.id where v.patient_id = t.id), '[]'),
    'plans', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'title', l.title, 'goal', l.goal, 'place', l.place, 'minutes', l.minutes, 'fee', l.fee, 'visits', l.visits, 'pay', l.pay,
        'status', l.status, 'patient_message', l.patient_message, 'closing_advice', l.closing_advice, 'professional', f.name,
        'times', case when l.status = 'sent' then (select jsonb_agg(jsonb_build_object('number', x.number, 'starts_at', x.starts_at, 'is_free', x.is_free) order by x.number)
          from private.plan_times(l.professional_id, l.place, l.minutes, l.weekdays, l.every_weeks, l.starts, l.first_day, l.visits) x) end) order by l.created_at desc)
      from public.plans l join public.professionals f on f.id = l.professional_id where l.patient_id = t.id and l.status <> 'withdrawn'), '[]'))
  from public.patients t join public.practices p on p.id = t.practice_id where t.link = p_link and p.is_active
$$;

-- As before, and the health background and exercises move too
create or replace function public.join_patients(p_keep uuid, p_drop uuid) returns void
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
  update public.exercises set patient_id = p_keep where patient_id = p_drop;
  -- The kept record's own answers win. The other's are added below them, so nothing is lost.
  if exists (select 1 from public.health where patient_id = p_keep) then
    update public.health h set other = left(concat_ws(E'\n', nullif(h.other, ''), 'From the joined record: ' || concat_ws('; ', nullif(x.conditions, ''), nullif(x.medicines, ''), nullif(x.allergies, ''), nullif(x.other, ''))), 1000)
    from public.health x where h.patient_id = p_keep and x.patient_id = p_drop and concat(x.conditions, x.medicines, x.allergies, x.other) <> '';
  else
    update public.health set patient_id = p_keep where patient_id = p_drop;
  end if;
  update public.patients set address = coalesce(address, d.address), area = coalesce(area, d.area), home_notes = coalesce(home_notes, d.home_notes), consent_at = coalesce(consent_at, d.consent_at) where id = p_keep;
  delete from public.patients where id = p_drop;
end $$;

-- Alerts: on a phone or computer where someone turned them on ----------------
create table public.alert_devices (
  id uuid primary key default gen_random_uuid(),
  practice_id uuid not null references public.practices(id) on delete cascade,
  member_id text not null references public.members(id) on delete cascade,
  endpoint text not null unique check (length(endpoint) <= 1000 and endpoint ~
    '^https://(fcm\.googleapis\.com|web\.push\.apple\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)/'),
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{80,100}$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{16,40}$'),
  created_at timestamptz not null default now()
);
create index alert_devices_member_idx on public.alert_devices (member_id);
create index alert_devices_practice_idx on public.alert_devices (practice_id);
alter table public.alert_devices enable row level security;
revoke all on public.alert_devices from anon, authenticated;
create policy alert_devices_select on public.alert_devices for select to authenticated using (member_id = (select auth.uid()));
create policy alert_devices_delete on public.alert_devices for delete to authenticated using (member_id = (select auth.uid()));
grant select, delete on public.alert_devices to authenticated;

-- A shared phone gives the same address to the next person, so it moves to them
create function public.save_alert_device(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_practice uuid := public.my_practice();
begin
  if v_practice is null then raise exception 'Please sign in first.'; end if;
  delete from public.alert_devices where endpoint = p_endpoint;
  insert into public.alert_devices (practice_id, member_id, endpoint, p256dh, auth) values (v_practice, auth.uid(), p_endpoint, p_p256dh, p_auth);
  delete from public.alert_devices d where d.member_id = auth.uid() and d.id not in
    (select n.id from public.alert_devices n where n.member_id = auth.uid() order by n.created_at desc, n.id limit 10);
end $$;

create table private.alerts (
  update_id uuid primary key references public.updates(id) on delete cascade,
  created_at timestamptz not null default now()
);
create function private.update_added() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.alert_devices d where d.practice_id = new.practice_id) then insert into private.alerts (update_id) values (new.id); end if;
  return null;
end $$;
create trigger update_added after insert on public.updates for each row execute function private.update_added();

-- The website sends alerts while nobody is signed in, so it proves itself with a key.
-- Only the key's SHA-256 is kept here, set with admin access.
create table private.alert_key (only_one boolean primary key default true check (only_one), sha256 text not null);
create function private.is_alert_key(p_key text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.alert_key k where k.sha256 = encode(sha256(convert_to(p_key, 'UTF8')), 'hex'))
$$;
create function public.set_alert_key(p_sha256 text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_sha256 is null or p_sha256 !~ '^[0-9a-f]{64}$' then raise exception 'Give the SHA-256 of the key, as 64 hex characters.'; end if;
  insert into private.alert_key (sha256) values (p_sha256) on conflict (only_one) do update set sha256 = excluded.sha256;
end $$;

-- Takes the waiting alerts, each once: to owners, reception and whoever treats the patient.
-- A phone shows them while locked, so they carry a first name and a time, never a reason.
create function public.take_alerts(p_key text)
returns table (patient_id uuid, kind text, patient text, detail text, endpoint text, p256dh text, auth text)
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_alert_key(p_key) then raise exception 'Wrong key.'; end if;
  return query
  with taken as (
    delete from private.alerts a where a.update_id in (select w.update_id from private.alerts w order by w.created_at limit 20 for update skip locked) returning a.*
  )
  select u.patient_id, u.kind, split_part(t.name, ' ', 1), case when u.kind in ('booked','moved','cancelled','late') then u.detail else '' end, d.endpoint, d.p256dh, d.auth
  from taken k join public.updates u on u.id = k.update_id join public.patients t on t.id = u.patient_id
  join public.members m on m.practice_id = u.practice_id and m.is_active
    and (m.role in ('owner','reception') or exists (select 1 from public.professionals f join public.visits v on v.professional_id = f.id where f.member_id = m.id and v.patient_id = t.id))
  join public.alert_devices d on d.member_id = m.id and d.practice_id = u.practice_id
  where k.created_at > now() - interval '1 hour';
end $$;
create function public.drop_alert_device(p_key text, p_endpoint text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_alert_key(p_key) then raise exception 'Wrong key.'; end if;
  delete from public.alert_devices where endpoint = p_endpoint;
end $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, n.nspname, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where (n.nspname = 'private' and p.proname in ('forget_reminder','number_receipt','write_health','update_added','is_alert_key'))
      or (n.nspname = 'public' and p.proname in ('mark_reminded','move_plan','save_health','patient_save_health','patient_did_exercise','save_alert_device','set_alert_key','take_alerts','drop_alert_device')) loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
    if f.proname in ('mark_reminded','move_plan','save_health','save_alert_device') then execute format('grant execute on function %s to authenticated', f.sig);
    elsif f.proname in ('patient_save_health','patient_did_exercise') then execute format('grant execute on function %s to anon, authenticated', f.sig);
    elsif f.proname in ('take_alerts','drop_alert_device') then execute format('grant execute on function %s to anon', f.sig);
    elsif f.proname = 'set_alert_key' then execute format('grant execute on function %s to service_role', f.sig);
    end if;
  end loop;
end $$;
