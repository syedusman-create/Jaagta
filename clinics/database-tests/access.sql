-- Two practices with made-up people. Asha owns a physiotherapy practice, Chetan works
-- there, Divya is its receptionist. Bala is a dentist with a practice of their own.
\set QUIET on
insert into auth."user" (id, email) values ('asha','asha@example.com'),('bala','bala@example.com'),('chetan','chetan@example.com'),('divya','divya@example.com'),('esha','esha@example.com');

create function pg_temp.login(who text) returns void language sql as $$
  select set_config('request.jwt.claims', case when who is null then '' else json_build_object('sub', who)::text end, false) $$;
create function pg_temp.ok(what text, passed boolean) returns void language plpgsql as $$
  begin if passed is not true then raise exception 'FAILED: %', what; end if; raise notice 'ok  %', what; end $$;
-- Runs a statement that must be refused, or must change no rows.
create function pg_temp.refused(what text, stmt text) returns void language plpgsql as $$
  declare n bigint; begin
    begin execute stmt; get diagnostics n = row_count;
    exception when others then raise notice 'ok  % (%)', what, sqlerrm; return; end;
    if n > 0 then raise exception 'FAILED: % changed or returned % rows', what, n; end if; raise notice 'ok  % (0 rows)', what; end $$;
create temp table ids (k text primary key, v text);
grant all on ids to public;
create function pg_temp.id(k text) returns uuid language sql as $$ select v::uuid from ids where ids.k = $1 $$;
create function pg_temp.txt(k text) returns text language sql as $$ select v from ids where ids.k = $1 $$;
-- A Monday at least two weeks away, at some minute of the day in India
create function pg_temp.monday(plus integer, m integer) returns timestamptz language sql as $$
  select ((now() at time zone 'Asia/Kolkata')::date + 21 - extract(isodow from now() at time zone 'Asia/Kolkata')::int + 1 + plus + make_interval(mins => m)) at time zone 'Asia/Kolkata' $$;
create function pg_temp.day(plus integer) returns date language sql as $$ select (pg_temp.monday(plus, 0) at time zone 'Asia/Kolkata')::date $$;

insert into public.platform_admins (user_id) values ('esha');
set role authenticated;

-- Joining
select pg_temp.login('esha');
insert into public.practice_invites (practice_name) values ('Asha Physio'), ('Bala Dental'), ('Old');
insert into ids select 'invite ' || practice_name, code from public.practice_invites;
reset role;
update public.practice_invites set expires_at = now() where practice_name = 'Old';
set role authenticated;
select pg_temp.login('asha');
select pg_temp.refused('a practice without an invite', $$select public.create_practice('nothing', 'x', 'Asha')$$);
select pg_temp.refused('a practice with an old invite', format('select public.create_practice(%L, %L, %L)', pg_temp.txt('invite Old'), 'x', 'Asha'));
select public.create_practice(pg_temp.txt('invite Asha Physio'), 'Asha Physio', 'Asha', '9000000001');
select pg_temp.refused('inviting a practice without being Jaagta', $$insert into public.practice_invites (practice_name) values ('x')$$);
select pg_temp.refused('making oneself Jaagta', $$insert into public.platform_admins (user_id) values ('asha')$$);
insert into public.team_invites (practice_id, full_name, role) values (public.my_practice(), 'Chetan', 'professional'), (public.my_practice(), 'Divya', 'reception');
insert into ids select 'join ' || full_name, code from public.team_invites;
select pg_temp.login('bala');
select pg_temp.refused('using an invite twice', format('select public.create_practice(%L, %L, %L)', pg_temp.txt('invite Asha Physio'), 'x', 'Bala'));
select public.create_practice(pg_temp.txt('invite Bala Dental'), 'Bala Dental', 'Bala');
select pg_temp.login('chetan'); select public.accept_team_invite(pg_temp.txt('join Chetan'));
select pg_temp.login('divya'); select public.accept_team_invite(pg_temp.txt('join Divya'));
select pg_temp.refused('reception invites someone', $$insert into public.team_invites (practice_id, full_name, role) values (public.my_practice(), 'x', 'owner')$$);
select pg_temp.refused('reception makes itself owner', $$update public.members set role = 'owner' where id = 'divya'$$);

-- Setting up
select pg_temp.login('asha');
insert into ids select 'asha pro', id::text from public.professionals where member_id = 'asha';
insert into ids select 'chetan pro', id::text from public.professionals where member_id = 'chetan';
select pg_temp.refused('publishing an empty page', 'select public.publish_practice(true)');
update public.practices set clinic_address = '1 Sample Road', home_areas = '{Indiranagar,Domlur}', upi_id = 'asha@upi';
update public.professionals set title = 'Physiotherapist', qualifications = 'BPT', registration = 'KA-1' where practice_id = public.my_practice();
insert into public.services (practice_id, name, minutes, clinic_fee, home_fee, is_first_visit) values (public.my_practice(), 'Assessment', 60, 800, 1200, true), (public.my_practice(), 'Session', 45, 600, null, false);
insert into ids select name, id::text from public.services;
insert into public.hours (practice_id, professional_id, weekday, place, starts, ends)
  select public.my_practice(), pg_temp.id('asha pro'), d, p, s, e from generate_series(1, 5) d, (values ('clinic', 540, 780), ('home', 840, 1080)) x(p, s, e);
insert into public.hours (practice_id, professional_id, weekday, place, starts, ends) values (public.my_practice(), pg_temp.id('chetan pro'), 1, 'clinic', 540, 780);
select pg_temp.refused('the last owner leaves', $$update public.members set is_active = false where id = 'asha'$$);
set role anon; select pg_temp.login(null);
select pg_temp.ok('a page is hidden until it is published', public.practice_page('asha-physio') is null);
select pg_temp.refused('booking a hidden practice', format('select * from public.first_visit_times(%L, %L, %L, %L, %L)', 'asha-physio', pg_temp.id('asha pro'), pg_temp.id('Assessment'), 'clinic', pg_temp.day(0)));
set role authenticated; select pg_temp.login('asha');
select public.publish_practice(true);

-- A new patient books
set role anon; select pg_temp.login(null);
select pg_temp.ok('the page shows both professionals', jsonb_array_length(public.practice_page('asha-physio')->'professionals') = 2);
select pg_temp.refused('a visitor reads patients', 'select 1 from public.patients');
select pg_temp.refused('a visitor reads the database''s own functions', $$select private.hold(gen_random_uuid())$$);
select pg_temp.ok('clinic times are inside clinic hours', (select min(starts_at) = pg_temp.monday(0, 540) and max(starts_at) = pg_temp.monday(0, 720) and count(*) = 7
  from public.first_visit_times('asha-physio', pg_temp.id('asha pro'), pg_temp.id('Assessment'), 'clinic', pg_temp.day(0), 1)));
select pg_temp.refused('a service that is not for new patients', format('select * from public.first_visit_times(%L, %L, %L, %L, %L)', 'asha-physio', pg_temp.id('asha pro'), pg_temp.id('Session'), 'clinic', pg_temp.day(0)));
create function pg_temp.book(who text, phone text, place text, at timestamptz, consent boolean default true, area text default 'Domlur') returns text language sql as $$
  select public.book_first_visit('asha-physio', pg_temp.id('asha pro'), pg_temp.id('Assessment'), place, at, who, phone, 'Knee pain', area, 'Flat 302, Sample Heights', 'Lift', consent) $$;
insert into ids select 'link meera', pg_temp.book('Meera Iyer', '90000 00002', 'home', pg_temp.monday(0, 900));
select pg_temp.refused('booking the same time twice', $$select pg_temp.book('Ravi', '9000000003', 'home', pg_temp.monday(0, 900))$$);
select pg_temp.refused('no time left to travel', $$select pg_temp.book('Ravi', '9000000003', 'home', pg_temp.monday(0, 960))$$);
select pg_temp.refused('a time outside working hours', $$select pg_temp.book('Ravi', '9000000003', 'clinic', pg_temp.monday(0, 60))$$);
select pg_temp.refused('a time in the past', $$select pg_temp.book('Ravi', '9000000003', 'clinic', pg_temp.monday(-28, 540))$$);
select pg_temp.refused('booking without agreeing', $$select pg_temp.book('Ravi', '9000000003', 'clinic', pg_temp.monday(0, 540), false)$$);
select pg_temp.refused('an area that is not visited', $$select pg_temp.book('Ravi', '9000000003', 'home', pg_temp.monday(1, 900), true, 'Whitefield')$$);
insert into ids select 'link impostor', pg_temp.book('Someone', '+919000000002', 'clinic', pg_temp.monday(1, 540));
select pg_temp.ok('a known phone number does not open earlier visits', jsonb_array_length(public.patient_page(pg_temp.txt('link impostor'))->'visits') = 1);
select pg_temp.ok('the patient''s page shows the visit and its code', public.patient_page(pg_temp.txt('link meera'))->'visits'->0->>'code' ~ '^\d{4}$');
select pg_temp.ok('a wrong link shows nothing', public.patient_page('x') is null);
select pg_temp.refused('publishing as a visitor', 'select public.publish_practice(false)');

-- Who sees what
set role authenticated; select pg_temp.login('asha');
insert into ids select 'meera', id::text from public.patients where name = 'Meera Iyer';
insert into ids select 'someone', id::text from public.patients where name = 'Someone';
insert into ids select 'meera visit', id::text from public.visits where patient_id = pg_temp.id('meera');
select pg_temp.ok('the owner sees two bookings waiting', (select count(*) = 2 from public.updates where seen_at is null));
select pg_temp.refused('the team reading a visit''s code', 'select code from public.visits');
select pg_temp.refused('changing a visit directly', 'update public.visits set fee = 0');
select pg_temp.refused('adding a visit directly', format('insert into public.visits (practice_id, patient_id, professional_id, title, place, minutes, fee, starts_at) values (public.my_practice(), %L, %L, %L, %L, 30, 0, now())', pg_temp.id('meera'), pg_temp.id('asha pro'), 'x', 'home'));
select pg_temp.login('chetan');
select pg_temp.refused('a professional sees a colleague''s patient', 'select 1 from public.patients');
select pg_temp.refused('a professional sees a colleague''s visit', 'select 1 from public.visits');
select pg_temp.refused('a professional cancels a colleague''s visit', format('select public.cancel_visit(%L)', pg_temp.id('meera visit')));
select pg_temp.refused('a professional changes the prices', 'update public.services set clinic_fee = 1');
select pg_temp.refused('a professional changes a colleague''s hours', format('delete from public.hours where professional_id = %L', pg_temp.id('asha pro')));
select pg_temp.login('bala');
select pg_temp.refused('another practice sees patients', 'select 1 from public.patients');
select pg_temp.refused('another practice sees visits', 'select 1 from public.visits');
select pg_temp.refused('another practice sees updates', 'select 1 from public.updates');
select pg_temp.refused('another practice moves a visit', format('select public.move_visit(%L, now() + interval ''9 days'')', pg_temp.id('meera visit')));
select pg_temp.refused('another practice makes a new link', format('select public.new_patient_link(%L)', pg_temp.id('meera')));
select pg_temp.refused('another practice makes a plan', format('select public.send_plan(%L, %L, ''x'', '''', ''home'', 45, 1, 1, ''1'', 1, 900, current_date + 9, ''each'')', pg_temp.id('meera'), pg_temp.id('asha pro')));
select pg_temp.refused('another practice looks into the diary', format('select * from public.plan_preview(%L, ''home'', 45, ''1'', 1, 900, current_date, 5)', pg_temp.id('asha pro')));

-- Reception arranges, but reads and writes no notes
select pg_temp.login('divya');
select pg_temp.ok('reception sees every patient', (select count(*) = 2 from public.patients));
select public.move_visit(pg_temp.id('meera visit'), pg_temp.monday(0, 930));
select pg_temp.refused('reception makes a plan', format('select public.send_plan(%L, %L, ''x'', '''', ''home'', 45, 1, 1, ''1'', 1, 900, current_date + 9, ''each'')', pg_temp.id('meera'), pg_temp.id('asha pro')));
select pg_temp.refused('reception writes a note', format('select public.finish_visit(%L, ''x'', '''')', pg_temp.id('meera visit')));

-- The visit
select pg_temp.login('asha');
select pg_temp.refused('starting a visit of another day', format('select public.start_visit(%L)', pg_temp.id('meera visit')));
reset role; update public.visits set starts_at = now() - interval '10 minutes', code = '4321' where id = pg_temp.id('meera visit'); set role authenticated;
select pg_temp.refused('a wrong code', format('select public.start_visit(%L, ''0000'')', pg_temp.id('meera visit')));
select public.start_visit(pg_temp.id('meera visit'), '4321');
select public.finish_visit(pg_temp.id('meera visit'), 'Private finding', 'Ice twice a day', 7);
select pg_temp.ok('the owner reads the note', (select note = 'Private finding' from public.visit_notes));
select pg_temp.login('divya'); select pg_temp.refused('reception reads a note', 'select 1 from public.visit_notes');
select public.set_paid(pg_temp.id('meera visit'), 'upi');
select pg_temp.login('bala'); select pg_temp.refused('another practice reads a note', 'select 1 from public.visit_notes');
set role anon; select pg_temp.login(null);
select pg_temp.ok('the patient sees the advice, not the note', public.patient_page(pg_temp.txt('link meera'))::text like '%Ice twice%' and public.patient_page(pg_temp.txt('link meera'))::text not like '%Private finding%');

-- A plan of six visits, Mondays and Thursdays at 3 pm. The second Monday is taken.
set role authenticated; select pg_temp.login('asha');
insert into ids select 'ravi', gen_random_uuid()::text;
insert into public.patients (practice_id, name, phone, created_by) values (public.my_practice(), 'Ravi Rao', '9000000003', 'asha');
update ids set v = (select id::text from public.patients where name = 'Ravi Rao') where k = 'ravi';
select public.book_visit(pg_temp.id('ravi'), pg_temp.id('asha pro'), pg_temp.id('Assessment'), 'home', pg_temp.monday(7, 900));
select pg_temp.refused('booking on top of another visit', format('select public.book_visit(%L, %L, %L, ''clinic'', %L)', pg_temp.id('ravi'), pg_temp.id('asha pro'), pg_temp.id('Assessment'), pg_temp.monday(7, 930)));
insert into ids select 'plan', public.send_plan(pg_temp.id('meera'), pg_temp.id('asha pro'), 'Knee rehabilitation', 'Climb stairs', 'home', 45, 900, 6, '1,4', 1, 900, pg_temp.day(0), 'each')::text;
select pg_temp.ok('nothing is booked before the patient agrees', (select count(*) = 0 from public.visits where plan_id = pg_temp.id('plan')));
set role anon; select pg_temp.login(null);
select pg_temp.ok('the patient sees every date, one of them taken', (select count(*) = 6 and count(*) filter (where not (x->>'is_free')::boolean) = 1 from jsonb_array_elements(public.patient_page(pg_temp.txt('link meera'))->'plans'->0->'times') x));
select pg_temp.refused('someone else accepts the plan', format('select public.patient_accept_plan(%L, %L)', pg_temp.txt('link impostor'), pg_temp.id('plan')));
select public.patient_ask_change(pg_temp.txt('link meera'), pg_temp.id('plan'), 'Could we start later?');
select pg_temp.refused('accepting while a change is asked', format('select public.patient_accept_plan(%L, %L)', pg_temp.txt('link meera'), pg_temp.id('plan')));
set role authenticated; select pg_temp.login('asha');
insert into ids select 'plan 2', public.send_plan(pg_temp.id('meera'), pg_temp.id('asha pro'), 'Knee rehabilitation', 'Climb stairs', 'home', 45, 900, 6, '4,1', 1, 900, pg_temp.day(0), 'each', false, pg_temp.id('plan'))::text;
set role anon; select pg_temp.login(null);
select public.patient_accept_plan(pg_temp.txt('link meera'), pg_temp.id('plan 2'));
select pg_temp.refused('accepting twice', format('select public.patient_accept_plan(%L, %L)', pg_temp.txt('link meera'), pg_temp.id('plan 2')));
set role authenticated; select pg_temp.login('asha');
select pg_temp.ok('five visits are booked and one waits for a time', (select count(*) filter (where status = 'booked') = 5 and count(*) filter (where status = 'unplaced') = 1 from public.visits where plan_id = pg_temp.id('plan 2')));
select pg_temp.ok('they are on the right days', (select array_agg(starts_at order by number) filter (where starts_at is not null) = array[pg_temp.monday(0,900), pg_temp.monday(3,900), pg_temp.monday(10,900), pg_temp.monday(14,900), pg_temp.monday(17,900)] from public.visits where plan_id = pg_temp.id('plan 2')));
insert into ids select 'waiting', id::text from public.visits where status = 'unplaced';
insert into ids select 'first', id::text from public.visits where plan_id = pg_temp.id('plan 2') and number = 1;
insert into ids select 'second', id::text from public.visits where plan_id = pg_temp.id('plan 2') and number = 2;
select pg_temp.ok('every two weeks', (select array_agg(starts_at order by number) = array[pg_temp.monday(0,600), pg_temp.monday(14,600), pg_temp.monday(28,600)] from public.plan_preview(pg_temp.id('asha pro'), 'clinic', 45, '1', 2, 600, pg_temp.day(0), 3)));

-- The patient arranges their own visits
set role anon; select pg_temp.login(null);
select pg_temp.ok('the patient is offered free times only', (select bool_and(starts_at >= pg_temp.monday(8, 0)) and count(*) > 0 from public.patient_times(pg_temp.txt('link meera'), pg_temp.id('waiting'), pg_temp.day(8), 1)));
select public.patient_move_visit(pg_temp.txt('link meera'), pg_temp.id('waiting'), pg_temp.monday(8, 900));
select pg_temp.refused('moving onto another visit', format('select public.patient_move_visit(%L, %L, %L)', pg_temp.txt('link meera'), pg_temp.id('waiting'), pg_temp.monday(7, 900)));
select pg_temp.refused('moving someone else''s visit', format('select public.patient_move_visit(%L, %L, %L)', pg_temp.txt('link impostor'), pg_temp.id('waiting'), pg_temp.monday(9, 900)));
select public.patient_cancel_visit(pg_temp.txt('link meera'), pg_temp.id('second'));
reset role; update public.visits set starts_at = now() + interval '5 hours' where id = pg_temp.id('first'); set role anon;
select pg_temp.refused('moving a visit too late', format('select public.patient_move_visit(%L, %L, %L)', pg_temp.txt('link meera'), pg_temp.id('first'), pg_temp.monday(9, 900)));
select public.patient_cancel_visit(pg_temp.txt('link meera'), pg_temp.id('first'));
set role authenticated; select pg_temp.login('asha');
select pg_temp.ok('a late cancellation counts, an early one does not', (select array_agg(status order by number) = array['late','cancelled'] from public.visits where id in (pg_temp.id('first'), pg_temp.id('second'))));

select pg_temp.ok('visits are numbered in the order they happen', (select bool_and(n = number) from (select number, row_number() over (order by starts_at nulls last) n from public.visits where plan_id = pg_temp.id('plan 2') and id <> pg_temp.id('first')) x) is not null and (select number = 3 from public.visits where id = pg_temp.id('waiting')));

-- A day off, asking for a new time, and ending the plan
insert into public.time_off (practice_id, professional_id, first_day, last_day) values (public.my_practice(), pg_temp.id('asha pro'), pg_temp.day(2), pg_temp.day(2));
select pg_temp.refused('booking on a day off', format('select public.book_visit(%L, %L, %L, ''clinic'', %L)', pg_temp.id('ravi'), pg_temp.id('asha pro'), pg_temp.id('Assessment'), pg_temp.monday(2, 600)));
select public.cancel_visit(pg_temp.id('waiting'), true);
select pg_temp.ok('the patient is asked for a new time', (select status = 'unplaced' and starts_at is null from public.visits where id = pg_temp.id('waiting')));
select public.close_plan(pg_temp.id('plan 2'), 'Keep up the exercises');
select pg_temp.ok('ending a plan cancels what was to come', (select count(*) = 0 from public.visits where plan_id = pg_temp.id('plan 2') and status in ('booked','unplaced')));

-- Joining two records, and a new link
select pg_temp.refused('joining records with different phones', format('select public.join_patients(%L, %L)', pg_temp.id('meera'), pg_temp.id('ravi')));
select public.join_patients(pg_temp.id('meera'), pg_temp.id('someone'));
select pg_temp.ok('the visits moved over', (select count(*) = 1 from public.visits where patient_id = pg_temp.id('meera') and plan_id is null and place = 'clinic'));
select public.new_patient_link(pg_temp.id('meera'));
set role anon; select pg_temp.login(null);
select pg_temp.ok('the other record''s link is gone', public.patient_page(pg_temp.txt('link impostor')) is null);
select pg_temp.ok('the old link is gone', public.patient_page(pg_temp.txt('link meera')) is null);

-- The full website
set role authenticated; select pg_temp.login('asha');
insert into public.topics (practice_id, slug, name, about, is_shown) values (public.my_practice(), 'knee-pain', 'Knee pain', 'About knees', true), (public.my_practice(), 'draft', 'Draft', 'Not checked yet', false);
insert into public.questions (practice_id, question, answer) values (public.my_practice(), 'Is there parking?', 'Yes, two spaces.');
insert into ids values ('picture', public.add_picture(null, 'The room', 800, 600, 'image/webp', 'QUJD')::text), ('portrait', public.add_picture(pg_temp.id('asha pro'), '', 400, 400, 'image/webp', 'QUJD')::text);
select pg_temp.ok('a new portrait takes the place of the old one', public.add_picture(pg_temp.id('asha pro'), '', 400, 400, 'image/webp', 'REVG') is not null and (select count(*) = 1 from public.pictures where professional_id = pg_temp.id('asha pro')));
select pg_temp.refused('the team reading picture data in lists', 'select data from public.pictures');
select pg_temp.ok('the page shows checked topics only', (select jsonb_array_length(x->'topics') = 1 and jsonb_array_length(x->'questions') = 1 and jsonb_array_length(x->'pictures') = 1 from public.practice_page((select slug from public.practices)) x));
insert into ids values ('asha practice', public.my_practice()::text);
select pg_temp.login('chetan');
select pg_temp.refused('a professional changing the website', 'update public.topics set name = ''x''');
select pg_temp.refused('a professional adding a picture', 'select public.add_picture(null, '''', 1, 1, ''image/webp'', ''QUJD'')');
select pg_temp.login('bala');
select pg_temp.refused('another practice sees topics', 'select 1 from public.topics');
select pg_temp.refused('another practice removes a picture', 'delete from public.pictures');
select pg_temp.refused('another practice adds to this one', format('insert into public.topics (practice_id, slug, name) values (%L, ''x'', ''x'')', pg_temp.id('asha practice')));
set role anon; select pg_temp.login(null);
select pg_temp.ok('visitors see a picture of an online page', public.picture(pg_temp.id('picture'))->>'data' = 'QUJD');
select pg_temp.refused('visitors read the tables', 'select 1 from public.topics');
set role authenticated; select pg_temp.login('asha');
select public.publish_practice(false);
set role anon; select pg_temp.login(null);
select pg_temp.ok('and none once it is offline', public.picture(pg_temp.id('picture')) is null);
set role authenticated; select pg_temp.login('asha');
select pg_temp.ok('but the team still does', public.picture(pg_temp.id('picture')) is not null);
select public.publish_practice(true);

-- Moving the rest of a plan
insert into ids values ('plan 3', public.send_plan(pg_temp.id('ravi'), pg_temp.id('asha pro'), 'Back', '', 'clinic', 45, 600, 4, '1', 1, 600, pg_temp.day(28), 'each', true)::text);
insert into ids values ('plan 4', public.send_plan(pg_temp.id('meera'), pg_temp.id('asha pro'), 'Neck', '', 'clinic', 45, 600, 1, '3', 1, 660, pg_temp.day(37), 'each', true)::text);
select pg_temp.ok('one time is taken, so one visit waits', public.move_plan(pg_temp.id('plan 3'), '3', 1, 660, pg_temp.day(30)) = 1);
select pg_temp.ok('the others moved', (select array_agg(starts_at order by number) filter (where starts_at is not null) = array[pg_temp.monday(30,660), pg_temp.monday(44,660), pg_temp.monday(51,660)] from public.visits where plan_id = pg_temp.id('plan 3')));
select pg_temp.ok('a plan can move by half an hour, onto its own old times', public.move_plan(pg_temp.id('plan 3'), '3', 1, 690, pg_temp.day(44)) = 0);
select pg_temp.login('chetan');
select pg_temp.refused('a colleague moves the plan', format('select public.move_plan(%L, ''3'', 1, 600, %L)', pg_temp.id('plan 3'), pg_temp.day(44)));

-- Reminders and receipts
select pg_temp.login('asha');
insert into ids select 'v1', id::text from public.visits where plan_id = pg_temp.id('plan 3') and number = 1;
insert into ids select 'v2', id::text from public.visits where plan_id = pg_temp.id('plan 3') and number = 2;
select public.mark_reminded(pg_temp.id('v1'));
select pg_temp.ok('a reminder is remembered', (select reminded_at is not null from public.visits where id = pg_temp.id('v1')));
select public.move_visit(pg_temp.id('v1'), pg_temp.monday(45, 700));
select pg_temp.ok('and forgotten when the visit moves', (select reminded_at is null from public.visits where id = pg_temp.id('v1')));
select public.set_paid(pg_temp.id('v1'), 'upi'), public.set_paid(pg_temp.id('v2'), 'cash');
select pg_temp.ok('receipts are numbered in order', (select b.receipt = a.receipt + 1 from public.visits a, public.visits b where a.id = pg_temp.id('v1') and b.id = pg_temp.id('v2')));
insert into ids select 'receipt', receipt::text from public.visits where id = pg_temp.id('v1');
select public.set_paid(pg_temp.id('v1'), null); select public.set_paid(pg_temp.id('v1'), 'cash');
select pg_temp.ok('a corrected payment keeps its number', (select receipt::text = pg_temp.txt('receipt') from public.visits where id = pg_temp.id('v1')));

-- Health background and exercises
insert into ids select 'ravi link', link from public.patients where id = pg_temp.id('ravi');
insert into public.exercises (practice_id, patient_id, name, often) values (public.my_practice(), pg_temp.id('ravi'), 'Heel slides', 'Twice a day');
insert into ids select 'exercise', id::text from public.exercises where name = 'Heel slides';
set role anon; select pg_temp.login(null);
select public.patient_save_health(pg_temp.txt('ravi link'), 'Diabetes', 'Metformin', 'Penicillin', '', 'Brother');
select pg_temp.refused('sending health details twice', format('select public.patient_save_health(%L, ''x'', '''', '''', '''', '''')', pg_temp.txt('ravi link')));
select pg_temp.ok('the link does not open the answers', public.patient_page(pg_temp.txt('ravi link'))::text !~ 'Diabetes|Penicillin' and (public.patient_page(pg_temp.txt('ravi link'))->>'has_health')::boolean);
select public.patient_did_exercise(pg_temp.txt('ravi link'), pg_temp.id('exercise'), true);
select pg_temp.ok('today is ticked', jsonb_array_length(public.patient_page(pg_temp.txt('ravi link'))->'exercises'->0->'days') = 1);
select pg_temp.refused('someone else''s exercise', format('select public.patient_did_exercise((select v from ids where k = ''link impostor''), %L, true)', pg_temp.id('exercise')));
set role authenticated; select pg_temp.login('asha');
select pg_temp.ok('the professional reads the answers', (select conditions = 'Diabetes' and from_patient from public.health where patient_id = pg_temp.id('ravi')));
select pg_temp.refused('changing health details directly', 'update public.health set conditions = ''x''');
select pg_temp.login('divya');
select pg_temp.refused('reception reads health details', 'select 1 from public.health');
select pg_temp.refused('reception changes them', format('select public.save_health(%L, '''', '''', '''', '''', '''')', pg_temp.id('ravi')));
select pg_temp.refused('reception sees exercises', 'select 1 from public.exercises');
select pg_temp.login('chetan');
select pg_temp.refused('a colleague reads health details', 'select 1 from public.health');
select pg_temp.login('bala');
select pg_temp.refused('another practice reads health details', 'select 1 from public.health');
select pg_temp.refused('another practice sees exercises', 'select 1 from public.exercises');

-- Alerts
select pg_temp.login('asha');
select public.save_alert_device('https://fcm.googleapis.com/fcm/send/a', repeat('a', 87), repeat('b', 22));
select pg_temp.login('chetan');
select public.save_alert_device('https://fcm.googleapis.com/fcm/send/c', repeat('a', 87), repeat('b', 22));
select pg_temp.refused('seeing a colleague''s devices', 'select 1 from public.alert_devices where member_id <> ''chetan''');
select pg_temp.refused('sending alerts to any address', 'select public.save_alert_device(''https://example.com/x'', repeat(''a'', 87), repeat(''b'', 22))');
select pg_temp.refused('setting the key without admin access', 'select public.set_alert_key(repeat(''a'', 64))');
reset role; select public.set_alert_key(encode(sha256('secret'), 'hex'));
insert into ids select 'v3', id::text from public.visits where plan_id = pg_temp.id('plan 3') and number = 3;
set role anon; select pg_temp.login(null);
select public.patient_cancel_visit(pg_temp.txt('ravi link'), pg_temp.id('v3'));
select pg_temp.refused('taking alerts without the key', 'select 1 from public.take_alerts(''wrong'')');
select pg_temp.ok('the owner is alerted, a colleague is not', (select array_agg(endpoint) = array['https://fcm.googleapis.com/fcm/send/a'] and min(patient) = 'Ravi' and min(kind) = 'cancelled' from public.take_alerts('secret')));
select pg_temp.refused('taking an alert twice', 'select 1 from public.take_alerts(''secret'')');

-- Someone who left sees nothing
set role authenticated; select pg_temp.login('asha');
update public.members set is_active = false where id = 'divya';
select pg_temp.login('divya');
select pg_temp.refused('someone who left sees patients', 'select 1 from public.patients');
reset role;
select pg_temp.ok('every table has row level security', (select bool_and(relrowsecurity) from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'));

-- An address that changes
set role authenticated; select pg_temp.login('asha');
create temp table was as select slug, is_published from public.practices;
select pg_temp.refused('a clinic at the photos address', $$update public.practices set slug = 'photos'$$);
update public.practices set slug = 'asha-physio-new';
select pg_temp.ok('the old address leads to the new one, if it was online', public.practice_moved((select slug from was)) is not distinct from (select case when is_published then 'asha-physio-new' end from was));
select pg_temp.refused('reading the list of old addresses', 'select 1 from private.old_addresses');
update public.practices set slug = (select slug from was);
select pg_temp.ok('and it can be taken back', public.practice_moved((select slug from was)) is null);
reset role;
select pg_temp.ok('a reserved name is known', private.reserved_address('sign-in') and not private.reserved_address('asha-physio'));

-- What search engines get
select pg_temp.ok('only pages that are online are listed', not exists (select 1 from jsonb_array_elements(public.published_practices()) x left join public.practices p on p.slug = x->>'slug' where p.is_published is not true or not p.is_active));
begin;
update public.practices set is_published = true, area = 'Indiranagar', city = 'Bengaluru';
set role anon;
select pg_temp.ok('a visitor can read the list', exists (select 1 from jsonb_array_elements(public.published_practices()) x where jsonb_array_length(x->'people') = 2 and jsonb_array_length(x->'topics') = 1));
select pg_temp.ok('the page has its area and city', (select public.practice_page(x->>'slug') @> '{"area":"Indiranagar","city":"Bengaluru"}' from jsonb_array_elements(public.published_practices()) x limit 1));
reset role;
update public.practices set is_published = false;
select pg_temp.ok('a page taken offline leaves the list', public.published_practices() = '[]');
rollback;

-- A practice can be deleted whole, but a professional with plans or visits can't
reset role;
begin;
set constraints all immediate;
select pg_temp.refused('deleting a professional who has plans', format('delete from public.professionals where id = %L', (select professional_id from public.plans limit 1)));
commit;
create temp table gone as select practice_id from public.plans limit 1;
delete from public.practices where id = (select practice_id from gone);
select pg_temp.ok('a practice with plans can be deleted', not exists (select 1 from public.plans where practice_id = (select practice_id from gone)) and not exists (select 1 from public.visits where practice_id = (select practice_id from gone)));
