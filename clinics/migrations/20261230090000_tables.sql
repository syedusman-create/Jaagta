-- Jaagta Clinics: tables.
--
-- Every row belongs to one practice: a clinic, or one professional working alone.
-- The keys (x_id, practice_id) make it impossible to link rows of two practices.
-- Times are kept as moments; days and opening hours are India time.

create schema private;

create table public.practices (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) between 3 and 60
    and slug not in ('dashboard','login','start','join','welcome','unauthorized','visits','api','icons')),
  name text not null check (length(trim(name)) between 1 and 120),
  about text check (length(about) <= 600),
  phone text check (length(phone) <= 20),
  clinic_address text check (length(clinic_address) <= 300),
  home_areas text[] not null default '{}' check (cardinality(home_areas) <= 40),
  upi_id text check (upi_id ~ '^[A-Za-z0-9._-]{2,64}@[A-Za-z0-9.-]{2,64}$'),
  -- Time to travel, kept free around each home visit
  travel_minutes integer not null default 30 check (travel_minutes between 0 and 180),
  -- How soon a patient can book, and how late they can still move or cancel
  notice_hours integer not null default 3 check (notice_hours between 0 and 168),
  late_hours integer not null default 12 check (late_hours between 0 and 72),
  is_published boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.members (
  id text primary key references auth."user"(id) on delete cascade,
  practice_id uuid not null references public.practices(id) on delete cascade,
  full_name text not null check (length(trim(full_name)) between 1 and 120),
  email text,
  phone text,
  role text not null check (role in ('owner','professional','reception')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (id, practice_id)
);
create index members_practice_idx on public.members (practice_id);

-- Someone patients can book
create table public.professionals (
  id uuid primary key default gen_random_uuid(),
  practice_id uuid not null references public.practices(id) on delete cascade,
  member_id text unique,
  name text not null check (length(trim(name)) between 1 and 120),
  title text not null default '' check (length(title) <= 80),
  qualifications text not null default '' check (length(qualifications) <= 200),
  registration text not null default '' check (length(registration) <= 80),
  practising_since integer check (practising_since between 1950 and 2100),
  languages text not null default '' check (length(languages) <= 120),
  treats text[] not null default '{}' check (cardinality(treats) <= 30),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (id, practice_id),
  foreign key (member_id, practice_id) references public.members(id, practice_id) on delete set null (member_id)
);
create index professionals_practice_idx on public.professionals (practice_id);

-- A price for the clinic, for home, or both: where it can happen is set on the service
create table public.services (
  id uuid primary key default gen_random_uuid(),
  practice_id uuid not null references public.practices(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  about text not null default '' check (length(about) <= 400),
  minutes integer not null check (minutes between 10 and 240),
  clinic_fee integer check (clinic_fee between 0 and 1000000),
  home_fee integer check (home_fee between 0 and 1000000),
  -- A new patient can book it from the website
  is_first_visit boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (id, practice_id),
  check (clinic_fee is not null or home_fee is not null)
);
create index services_practice_idx on public.services (practice_id);

-- Minutes from midnight; weekday 1 is Monday
create table public.hours (
  id uuid primary key default gen_random_uuid(),
  practice_id uuid not null,
  professional_id uuid not null,
  weekday integer not null check (weekday between 1 and 7),
  place text not null check (place in ('clinic','home')),
  starts integer not null check (starts between 0 and 1439),
  ends integer not null check (ends between 1 and 1440),
  check (ends > starts),
  foreign key (professional_id, practice_id) references public.professionals(id, practice_id) on delete cascade
);
create index hours_professional_idx on public.hours (professional_id, weekday);

create table public.time_off (
  id uuid primary key default gen_random_uuid(),
  practice_id uuid not null,
  professional_id uuid not null,
  first_day date not null,
  last_day date not null,
  check (last_day >= first_day),
  foreign key (professional_id, practice_id) references public.professionals(id, practice_id) on delete cascade
);
create index time_off_professional_idx on public.time_off (professional_id, last_day);

create table public.patients (
  id uuid primary key default gen_random_uuid(),
  practice_id uuid not null references public.practices(id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 80),
  phone text not null check (phone ~ '^\+?[0-9]{10,15}$'),
  address text check (length(address) <= 400),
  area text check (length(area) <= 80),
  -- Floor or lift, and who will be at home
  home_notes text check (length(home_notes) <= 300),
  -- Opens the patient's own page. Anyone who has it can see their visits.
  link text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  consent_at timestamptz,
  created_by text references auth."user"(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (id, practice_id)
);
create index patients_practice_idx on public.patients (practice_id, created_at desc);
create index patients_phone_idx on public.patients (practice_id, right(phone, 10));

create table public.plans (
  id uuid primary key default gen_random_uuid(),
  practice_id uuid not null,
  patient_id uuid not null,
  professional_id uuid not null,
  title text not null check (length(trim(title)) between 1 and 120),
  goal text not null default '' check (length(goal) <= 600),
  place text not null check (place in ('clinic','home')),
  minutes integer not null check (minutes between 10 and 240),
  fee integer not null check (fee between 0 and 1000000),
  visits integer not null check (visits between 1 and 60),
  weekdays integer[] not null check (cardinality(weekdays) between 1 and 7 and weekdays <@ array[1,2,3,4,5,6,7]),
  every_weeks integer not null default 1 check (every_weeks between 1 and 12),
  starts integer not null check (starts between 0 and 1439),
  first_day date not null,
  pay text not null default 'each' check (pay in ('each','advance')),
  status text not null default 'sent' check (status in ('sent','changes','accepted','closed','withdrawn')),
  patient_message text check (length(patient_message) <= 600),
  closing_advice text check (length(closing_advice) <= 1000),
  accepted_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, practice_id),
  foreign key (patient_id, practice_id) references public.patients(id, practice_id) on delete cascade,
  foreign key (professional_id, practice_id) references public.professionals(id, practice_id)
);
create index plans_patient_idx on public.plans (patient_id);
create index plans_practice_idx on public.plans (practice_id, status);
create index plans_professional_idx on public.plans (professional_id);

create table public.visits (
  id uuid primary key default gen_random_uuid(),
  practice_id uuid not null,
  patient_id uuid not null,
  professional_id uuid not null,
  plan_id uuid,
  -- Its place in the plan: 1, 2, 3...
  number integer,
  title text not null check (length(title) <= 120),
  reason text check (length(reason) <= 600),
  place text not null check (place in ('clinic','home')),
  minutes integer not null check (minutes between 10 and 240),
  fee integer not null check (fee between 0 and 1000000),
  -- Null while the patient still has to pick a time
  starts_at timestamptz,
  status text not null default 'booked' check (status in ('booked','unplaced','done','missed','cancelled','late')),
  booked_online boolean not null default false,
  -- The patient reads this out when a home visit starts
  code text not null default lpad((floor(random() * 10000))::int::text, 4, '0'),
  started_at timestamptz,
  code_matched boolean,
  paid_at timestamptz,
  paid_by text check (paid_by in ('upi','cash','card','other')),
  created_at timestamptz not null default now(),
  unique (id, practice_id),
  check (starts_at is not null or status in ('unplaced','cancelled')),
  foreign key (patient_id, practice_id) references public.patients(id, practice_id) on delete cascade,
  foreign key (professional_id, practice_id) references public.professionals(id, practice_id),
  foreign key (plan_id, practice_id) references public.plans(id, practice_id) on delete cascade
);
create index visits_professional_idx on public.visits (professional_id, starts_at);
create index visits_practice_idx on public.visits (practice_id, starts_at);
create index visits_patient_idx on public.visits (patient_id, starts_at);
create index visits_plan_idx on public.visits (plan_id);

-- Apart from visits, because reception must not read them
create table public.visit_notes (
  visit_id uuid primary key,
  practice_id uuid not null,
  note text not null default '' check (length(note) <= 4000),
  -- Shown to the patient on their page
  advice text not null default '' check (length(advice) <= 1000),
  -- How bad it is today, 0 to 10
  score integer check (score between 0 and 10),
  written_by text references auth."user"(id) on delete set null,
  written_at timestamptz not null default now(),
  foreign key (visit_id, practice_id) references public.visits(id, practice_id) on delete cascade
);
create index visit_notes_practice_idx on public.visit_notes (practice_id);

-- What patients did on their own, for the team to see
create table public.updates (
  id uuid primary key default gen_random_uuid(),
  practice_id uuid not null,
  patient_id uuid not null,
  kind text not null check (kind in ('booked','accepted','changes','moved','cancelled','late')),
  detail text not null default '',
  seen_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (patient_id, practice_id) references public.patients(id, practice_id) on delete cascade
);
create index updates_practice_idx on public.updates (practice_id, created_at desc) where seen_at is null;
create index updates_patient_idx on public.updates (patient_id);

-- Joining ------------------------------------------------------------------

-- The people at Jaagta who may invite practices. It gives no access to any practice's data.
create table public.platform_admins (
  user_id text primary key references auth."user"(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table public.practice_invites (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default replace(gen_random_uuid()::text, '-', ''),
  practice_name text not null check (length(trim(practice_name)) between 1 and 120),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  used_at timestamptz
);
create table public.team_invites (
  id uuid primary key default gen_random_uuid(),
  practice_id uuid not null references public.practices(id) on delete cascade,
  code text not null unique default replace(gen_random_uuid()::text, '-', ''),
  full_name text not null check (length(trim(full_name)) between 1 and 120),
  role text not null check (role in ('owner','professional','reception')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  used_at timestamptz
);
create index team_invites_practice_idx on public.team_invites (practice_id);
