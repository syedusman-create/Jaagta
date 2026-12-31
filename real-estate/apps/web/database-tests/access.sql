-- Two agencies, Asha's and Bala's. Chetan is an agent in Asha's.
\set QUIET on
insert into auth."user" (id, email) values ('asha','asha@example.com'),('bala','bala@example.com'),('chetan','chetan@example.com'),('dev','dev@example.com'),('esha','esha@example.com');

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

insert into public.platform_admins (user_id) values ('esha');

set role authenticated;

-- Only Jaagta invites agencies. Esha works at Jaagta.
select pg_temp.login('esha');
insert into public.agency_invites (agency_name) values ('Asha Homes'), ('Bala Realty'), ('Spare'), ('Old');
insert into ids select 'invite ' || agency_name, code from public.agency_invites;
reset role;
update public.agency_invites set expires_at = now() where agency_name = 'Old';
set role authenticated;

-- Joining
select pg_temp.login('asha');
select pg_temp.refused('an agency without an invite', $$select public.create_agency('nothing', 'Asha Homes', 'Asha')$$);
select pg_temp.refused('an agency with an empty invite', $$select public.create_agency(null, 'Asha Homes', 'Asha')$$);
select pg_temp.refused('an agency with an old invite', format('select public.create_agency(%L, %L, %L)', (select v from ids where k = 'invite Old'), 'Asha Homes', 'Asha'));
select public.create_agency((select v from ids where k = 'invite Asha Homes'), 'Asha Homes', 'Asha');
select pg_temp.refused('a second agency for the same person', format('select public.create_agency(%L, %L, %L)', (select v from ids where k = 'invite Spare'), 'Again', 'Asha'));
select pg_temp.refused('an agency reads the agency invites', 'select 1 from public.agency_invites');
select pg_temp.refused('an agency invites an agency', $$insert into public.agency_invites (agency_name) values ('x')$$);
select pg_temp.refused('an agency makes itself Jaagta', $$insert into public.platform_admins (user_id) values ('asha')$$);
select pg_temp.ok('starts with a pipeline of six stages', (select count(*) = 6 from public.pipeline_stages));
insert into public.team_invites (full_name, role) values ('Chetan', 'agent');
insert into ids select 'code', code from public.team_invites;
insert into ids select 'tenant', public.crm_current_tenant_id();
select pg_temp.login('bala');
select pg_temp.refused('an agency invite works only once', format('select public.create_agency(%L, %L, %L)', (select v from ids where k = 'invite Asha Homes'), 'Bala Realty', 'Bala'));
select public.create_agency((select v from ids where k = 'invite Bala Realty'), 'Bala Realty', 'Bala');
select pg_temp.ok('Bala sees no invites of Asha', (select count(*) = 0 from public.team_invites));
select pg_temp.login('chetan');
select pg_temp.ok('no agency yet, sees nothing', (select count(*) = 0 from public.tenants) and (select count(*) = 0 from public.users));
select public.accept_invite((select v from ids where k = 'code'));
select pg_temp.ok('Chetan joined Asha as an agent', (select role = 'agent' and tenant_code like 'asha-homes-%' from public.users where id = 'chetan'));
select pg_temp.login('dev');
select pg_temp.refused('an invite works only once', format('select public.accept_invite(%L)', (select v from ids where k = 'code')));

-- Asha fills her agency
select pg_temp.login('asha');
with l as (insert into public.locations (name, slug, location_type, latitude, longitude) values ('Whitefield','whitefield','locality',12.97,77.75) returning id)
  insert into ids select 'location', id from l;
with p as (insert into public.projects (name, slug, location_id, status) values ('Lake View','lake-view', pg_temp.id('location'), 'ready_to_move') returning id) insert into ids select 'project', id from p;
with u as (insert into public.units (project_id, unit_number, bedrooms, asking_price) values (pg_temp.id('project'), 'A-101', 3, 9000000), (pg_temp.id('project'), 'A-102', 1, 30000000) returning id, unit_number)
  insert into ids select 'unit-' || unit_number, id from u;
with p as (insert into public.people (display_name) values ('Asha buyer') returning id) insert into ids select 'person', id from p;
insert into public.person_phones (person_id, phone_number, normalized_phone, is_primary) values (pg_temp.id('person'), '99', '99', true);
with l as (insert into public.leads (person_id, assigned_user_id, temperature) values (pg_temp.id('person'), 'asha', 'hot') returning id, pipeline_id) insert into ids select 'lead', id from l;
insert into public.requirements (lead_id, requirement_type, budget_max, bedrooms_min, bedrooms_max, notes) values (pg_temp.id('lead'), 'buy', 10000000, 3, 3, 'whitefield');
select pg_temp.ok('buyer notes linked to a known area', (select count(*) = 1 from public.requirement_locations));
select public.run_property_recommendations(pg_temp.id('lead'));
select pg_temp.ok('best match is the 3 BHK in budget', (select unit_number = 'A-101' and total_score > 80 and location_name = 'Whitefield' from public.get_property_recommendations(pg_temp.id('lead')) where rank = 1));
select pg_temp.ok('two homes matched', (select count(*) = 2 from public.get_property_recommendations(pg_temp.id('lead'))));
with d as (select public.ensure_lead_deal(pg_temp.id('lead'), null) id) insert into ids select 'deal', id from d;
select pg_temp.ok('one deal for each lead', public.ensure_lead_deal(pg_temp.id('lead')) = pg_temp.id('deal'));
insert into public.tasks (lead_id, assigned_to, task_type, title, scheduled_at) values (pg_temp.id('lead'), 'asha', 'call', 'Call', now());
insert into public.communication_shares (lead_id, person_id, channel, message_body) values (pg_temp.id('lead'), pg_temp.id('person'), 'whatsapp', 'Hi');
select pg_temp.ok('sharing marks the lead as contacted', (select last_contact_at is not null from public.leads));

-- Every table and view: Bala must see none of Asha's rows
select pg_temp.login('bala');
do $$ declare t record; n bigint; begin
  for t in select c.relname from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attname = 'tenant_id' where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','v') loop
    execute format('select count(*) from public.%I where tenant_id is distinct from public.crm_current_tenant_id()', t.relname) into n;
    perform pg_temp.ok('Bala sees only own rows in ' || t.relname, n = 0);
  end loop;
end $$;
select pg_temp.ok('Bala sees one agency, one person, no homes or buyers', (select count(*) = 1 from public.tenants) and (select count(*) = 1 from public.users)
  and (select count(*) = 0 from public.projects) and (select count(*) = 0 from public.people) and (select count(*) = 0 from public.lead_activity_timeline));
select pg_temp.refused('Bala changes a lead of Asha', format('update public.leads set notes = ''x'' where id = %L', pg_temp.id('lead')));
select pg_temp.refused('Bala deletes a home of Asha', format('delete from public.units where id = %L', pg_temp.id('unit-A-101')));
select pg_temp.refused('Bala adds a buyer into Asha', format('insert into public.people (tenant_id, display_name) values (%L, ''x'')', (select v from ids where k = 'tenant')));
select pg_temp.refused('Bala makes a lead on a buyer of Asha', format('insert into public.leads (person_id) values (%L)', pg_temp.id('person')));
select pg_temp.refused('Bala adds a home to a project of Asha', format('insert into public.units (project_id, unit_number) values (%L, ''Z'')', pg_temp.id('project')));
select pg_temp.refused('Bala runs matching on a lead of Asha', format('select public.run_property_recommendations(%L)', pg_temp.id('lead')));
select pg_temp.refused('Bala opens a deal on a lead of Asha', format('select public.ensure_lead_deal(%L)', pg_temp.id('lead')));
select pg_temp.refused('Bala reassigns a lead of Asha', format('select public.reassign_lead(%L, ''bala'')', pg_temp.id('lead')));
select pg_temp.ok('Bala cannot learn that a phone number is a buyer of Asha', not public.crm_contact_exists('99', null));
select pg_temp.refused('Bala moves into the agency of Asha', $$update public.users set tenant_id = gen_random_uuid() where id = 'bala'$$);
insert into public.projects (name, slug) values ('Lake View', 'lake-view');
insert into public.people (display_name) values ('Bala buyer');
select pg_temp.ok('the same project name works in two agencies', (select count(*) = 1 from public.projects));

-- Chetan, an agent in Asha's team
select pg_temp.login('chetan');
select pg_temp.ok('agent sees the homes', (select count(*) = 2 from public.units));
select pg_temp.ok('agent sees no lead, buyer, phone, deal or task of Asha', (select count(*) = 0 from public.leads) and (select count(*) = 0 from public.people)
  and (select count(*) = 0 from public.person_phones) and (select count(*) = 0 from public.deals) and (select count(*) = 0 from public.tasks) and (select count(*) = 0 from public.lead_dashboard));
select pg_temp.ok('agent is told the buyer is already known', public.crm_contact_exists('99', null));
select pg_temp.refused('agent changes a home', 'update public.units set asking_price = 1');
select pg_temp.refused('agent makes themselves admin', $$update public.users set role = 'admin' where id = 'chetan'$$);
select pg_temp.refused('agent invites someone', $$insert into public.team_invites (full_name) values ('x')$$);
select pg_temp.refused('agent imports leads', $$select public.bulk_ingest_leads('[]')$$);
with p as (insert into public.people (display_name) values ('Chetan buyer') returning id) insert into ids select 'person2', id from p;
insert into public.leads (person_id, assigned_user_id) values (pg_temp.id('person2'), 'chetan');
select pg_temp.refused('agent adds a lead for someone else', format('insert into public.leads (person_id, assigned_user_id, closed_at) values (%L, ''asha'', now())', pg_temp.id('person2')));
select pg_temp.refused('agent gives a lead away', $$update public.leads set assigned_user_id = 'asha'$$);
update public.leads set status_id = (select id from public.pipeline_stages where name = 'Site visit');
select pg_temp.ok('stage change is in the history', (select count(*) = 1 from public.lead_activity_timeline where activity_type = 'status_change' and detail = 'New → Site visit' and actor_name = 'Chetan'));

-- Asha as manager
select pg_temp.login('asha');
select pg_temp.ok('admin sees both leads', (select count(*) = 2 from public.leads));
select public.reassign_lead(pg_temp.id('lead'), 'chetan', 'On leave');
select pg_temp.ok('assignment history kept', (select count(*) = 2 and count(ended_at) = 1 from public.lead_assignments where lead_id = pg_temp.id('lead')));
select pg_temp.refused('a lead given to someone in another agency', format('select public.reassign_lead(%L, ''bala'')', pg_temp.id('lead')));
select pg_temp.refused('the last admin leaves', $$update public.users set is_active = false where id = 'asha'$$);
select pg_temp.ok('import: one new, one known, one bad row', (select r->0->>'is_existing_person' = 'false' and r->1->>'is_existing_person' = 'true' and r->1->>'owner_preserved' = 'true' and r->2->>'ok' = 'false'
  from public.bulk_ingest_leads('[{"first_name":"New","phone":"+91 98","budget_max":"5000000","source_name":"99acres"},{"first_name":"Known","phone":"99"},{"first_name":"No contact"}]') r));
select pg_temp.ok('imported lead counted under its source', (select leads = 1 from public.source_sales_performance where source_name = '99acres'));
select pg_temp.ok('reports add up', (select total_leads = 3 and hot_leads = 1 and available_units = 2 from public.tenant_dashboard_metrics)
  and (select sum(leads) = 2 from public.agent_sales_performance) and (select sum(opportunities) = 2 from public.sales_funnel_performance));
update public.users set role = 'manager' where id = 'chetan';
select pg_temp.login('chetan');
select pg_temp.refused('a manager makes themselves admin', $$update public.users set role = 'admin' where id = 'chetan'$$);
select pg_temp.refused('a manager invites an admin', $$insert into public.team_invites (full_name, role) values ('x', 'admin')$$);
select pg_temp.login('asha');
update public.users set is_active = false where id = 'chetan';
select pg_temp.login('chetan');
select pg_temp.ok('switched-off member sees nothing', (select count(*) = 0 from public.leads) and (select count(*) = 0 from public.units) and (select count(*) = 1 from public.users));

-- Inviting agencies gives no view into them
select pg_temp.login('esha');
select pg_temp.ok('Jaagta sees which invites were used', (select count(*) = 2 from public.agency_invites where used_at is not null));
select pg_temp.refused('Jaagta reads an agency''s homes, buyers or team', 'select 1 from public.units union all select 1 from public.leads union all select 1 from public.users');
select pg_temp.refused('Jaagta cancels a used invite', $$delete from public.agency_invites where agency_name = 'Asha Homes'$$);

-- Signed out
select pg_temp.login(null);
set role anon;
do $$ declare t record; begin
  for t in select relname from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r','v') loop
    perform pg_temp.ok('signed out cannot read ' || t.relname, not has_table_privilege('anon', format('public.%I', t.relname), 'select,insert,update,delete'));
  end loop;
end $$;
select pg_temp.refused('signed out creates an agency', format('select public.create_agency(%L, %L, %L)', (select v from ids where k = 'invite Spare'), 'x', 'x'));
select pg_temp.refused('a used agency invite shows nothing', format('select * from public.agency_invite_details(%L)', (select v from ids where k = 'invite Asha Homes')));
select pg_temp.ok('an open agency invite shows its name', (select agency_name = 'Spare' from public.agency_invite_details((select v from ids where k = 'invite Spare'))));
select pg_temp.refused('a used invite shows nothing', format('select * from public.invite_details(%L)', (select v from ids where k = 'code')));

-- Websites
set role authenticated;
select pg_temp.login('asha');
select pg_temp.refused('a website at a reserved address', $$insert into public.agency_sites (slug) values ('dashboard')$$);
select pg_temp.refused('a website at the photos address', $$insert into public.agency_sites (slug) values ('photos')$$);
insert into public.agency_sites (slug, headline) values ('asha-homes', 'Homes in Whitefield');
with l as (insert into public.listings (unit_id, listing_type, status, asking_price) values (pg_temp.id('unit-A-101'), 'resale', 'active', 8800000) returning id) insert into ids select 'listing', id from l;
insert into public.listings (unit_id, listing_type, status, description) values (pg_temp.id('unit-A-102'), 'resale', 'draft', 'Draft home');
insert into ids select k, gen_random_uuid() from unnest(array['photo1', 'photo2']) k;
insert into public.home_photos (id, unit_id) values (pg_temp.id('photo1'), pg_temp.id('unit-A-101'));
insert into public.home_photos (id, unit_id) values (pg_temp.id('photo2'), pg_temp.id('unit-A-101'));
select pg_temp.ok('photos are kept in the order they were added', (select position = 1 from public.home_photos where id = pg_temp.id('photo2')));
update public.home_photos set position = -1 where id = pg_temp.id('photo2');
insert into public.home_photos (unit_id) select pg_temp.id('unit-A-102') from generate_series(1, 20);
select pg_temp.refused('a 21st photo', format('insert into public.home_photos (unit_id) values (%L)', pg_temp.id('unit-A-102')));
update public.users set is_active = true, role = 'agent' where id = 'chetan';
select pg_temp.login('chetan');
select pg_temp.ok('an agent sees the photos', (select count(*) = 22 from public.home_photos));
select pg_temp.refused('an agent adds a photo', format('insert into public.home_photos (unit_id) values (%L)', pg_temp.id('unit-A-101')));
select pg_temp.refused('an agent removes a photo', format('delete from public.home_photos where id = %L', pg_temp.id('photo1')));
select pg_temp.login('asha');
update public.users set is_active = false, role = 'manager' where id = 'chetan';
select pg_temp.login('bala');
select pg_temp.ok('another agency sees no photos', (select count(*) = 0 from public.home_photos));
select pg_temp.refused('another agency adds a photo', format('insert into public.home_photos (unit_id) values (%L)', pg_temp.id('unit-A-101')));
select pg_temp.refused('another agency removes a photo', format('delete from public.home_photos where id = %L', pg_temp.id('photo1')));
select pg_temp.refused('another agency reorders photos', format('update public.home_photos set position = 5 where id = %L', pg_temp.id('photo1')));
select pg_temp.refused('another agency takes the same address', $$insert into public.agency_sites (slug) values ('asha-homes')$$);
select pg_temp.refused('another agency edits the website', $$update public.agency_sites set headline = 'x'$$);
insert into public.agency_sites (slug, is_published) values ('bala-realty', true);
select pg_temp.login(null);
set role anon;
select pg_temp.ok('an unpublished website shows nothing', public.agency_site('asha-homes') is null);
select pg_temp.refused('an enquiry to an unpublished website', $$select public.send_enquiry('asha-homes', 'Ravi', '9876543210')$$);
reset role; update public.agency_sites set is_published = true; set role anon;
select pg_temp.ok('a visitor sees the active home and no draft', (select jsonb_array_length(s->'homes') = 1 and s->'homes'->0->>'price' = '8800000' from public.agency_site('Asha-Homes') s));
select pg_temp.ok('a visitor never sees the unit number, buyers or own price', (select s::text !~ 'A-101|A-102|Asha buyer|Draft home|9000000|tenant' from public.agency_site('asha-homes') s));
select pg_temp.ok('a visitor gets the ids of the photos, cover first', (select s->'homes'->0->'photos' = jsonb_build_array(pg_temp.id('photo2'), pg_temp.id('photo1')) from public.agency_site('asha-homes') s));
select pg_temp.refused('a visitor reads the photo table', 'select * from public.home_photos');
select pg_temp.ok('the other website does not show the home', (select jsonb_array_length(public.agency_site('bala-realty')->'homes') = 0));
select pg_temp.refused('a visitor reads the listings behind it', $$select * from private.site_listings(gen_random_uuid())$$);
select pg_temp.refused('an enquiry without a real phone number', $$select public.send_enquiry('asha-homes', 'Ravi', '12345')$$);
select public.send_enquiry('asha-homes', 'Ravi  Kumar', '+91 98765 43210', 'Is it available?', pg_temp.id('listing'));
select public.send_enquiry('asha-homes', 'Ravi', '98765-43210', 'Calling again');
select public.send_enquiry('bala-realty', 'Ravi', '9876543210', null, pg_temp.id('listing'));
select public.send_enquiry('asha-homes', 'Ravi', '9876543210') from generate_series(1, 3);
select pg_temp.refused('a sixth enquiry within an hour from one number', $$select public.send_enquiry('asha-homes', 'Ravi', '9876543210')$$);

-- Alerts for new enquiries
select pg_temp.refused('a visitor takes alerts without the key', $$select * from public.take_enquiry_alerts('guess')$$);
select pg_temp.refused('a visitor takes alerts with no key', 'select * from public.take_enquiry_alerts(null)');
select pg_temp.refused('a visitor sets the key', $$select public.set_alert_key(repeat('a', 64))$$);
select pg_temp.refused('a visitor drops a device', $$select public.drop_alert_device('guess', 'x')$$);
select pg_temp.refused('a visitor saves a device', $$select public.save_alert_device('https://fcm.googleapis.com/fcm/send/v', repeat('A', 87), repeat('B', 22))$$);
reset role;
set role service_role;
select public.set_alert_key(repeat('a', 64));
select public.set_alert_key(encode(sha256('test key'), 'hex'));
select pg_temp.refused('a key that is not a hash', $$select public.set_alert_key('test key')$$);
reset role;
select pg_temp.ok('there is one alert key', (select count(*) = 1 from private.alert_key));
select pg_temp.ok('one alert waits for each enquiry', (select count(*) = 6 from private.enquiry_alerts));
set role authenticated;
select pg_temp.login('bala');
select public.save_alert_device('https://fcm.googleapis.com/fcm/send/shared', repeat('A', 87), repeat('B', 22));
select pg_temp.login('asha');
select pg_temp.refused('alerts sent to an unknown address', $$select public.save_alert_device('https://fcm.googleapis.com.example.com/x', repeat('A', 87), repeat('B', 22))$$);
select pg_temp.refused('another agency sees or removes a device', 'delete from public.alert_devices');
select public.save_alert_device('https://fcm.googleapis.com/fcm/send/shared', repeat('A', 87), repeat('B', 22));
select public.save_alert_device('https://web.push.apple.com/asha', repeat('A', 87), repeat('B', 22));
select pg_temp.ok('a shared phone moves to whoever turned alerts on last', (select count(*) = 2 from public.alert_devices));
select pg_temp.login('bala');
select pg_temp.ok('and leaves the person before', (select count(*) = 0 from public.alert_devices));
select public.save_alert_device('https://fcm.googleapis.com/fcm/send/bala', repeat('A', 87), repeat('B', 22));
select pg_temp.refused('an admin of an agency sets the key', $$select public.set_alert_key(repeat('a', 64))$$);
select pg_temp.refused('someone signed in takes alerts', $$select * from public.take_enquiry_alerts('test key')$$);
select pg_temp.login(null);
set role anon;
create temp table sent as select * from public.take_enquiry_alerts('test key');
select pg_temp.ok('each enquiry alerts every device of its own agent and nobody else', (select count(*) = 11 and count(*) filter (where endpoint like '%bala') = 1 and count(*) filter (where home is not null) = 2 from sent));
select pg_temp.refused('an alert is sent twice', $$select * from public.take_enquiry_alerts('test key')$$);
select public.drop_alert_device('test key', 'https://web.push.apple.com/asha');
set role authenticated;
select pg_temp.login('asha');
select pg_temp.ok('a device that is gone is forgotten', (select count(*) = 1 from public.alert_devices));
select pg_temp.login(null);
set role anon;
set role authenticated;
select pg_temp.login('asha');
select pg_temp.ok('one buyer and one lead for five enquiries', (select count(*) = 1 from public.people where display_name = 'Ravi Kumar')
  and (select count(*) = 1 and min(l.assigned_user_id) = 'asha' from public.leads l join public.people p on p.id = l.person_id where p.display_name = 'Ravi Kumar')
  and (select count(*) = 5 from public.lead_source_records where raw_payload->>'phone' like '%9876543210'));
select pg_temp.ok('the agent gets a task naming the home', (select count(*) = 1 from public.tasks where task_type = 'callback' and assigned_to = 'asha' and description like '%A-101%Is it available?'));
select pg_temp.login('bala');
select pg_temp.ok('an enquiry stays with its own agency', (select count(*) = 1 from public.lead_source_records) and (select count(*) = 0 from public.tasks where description like '%A-101%'));


-- Enquiry inbox
select pg_temp.login('asha');
insert into ids select 'enquiry', lead_id from public.enquiry_inbox;
select pg_temp.ok('the inbox has one row for each buyer, and no imported leads', (select count(*) = 1 and min(enquiries) = 5 and min(home) is null and min(waiting_since) is not null from public.enquiry_inbox));
select pg_temp.login('bala');
select pg_temp.refused('another agency marks it as answered', format('select public.mark_enquiry_replied(%L)', pg_temp.id('enquiry')));
select pg_temp.login('asha');
select public.mark_enquiry_replied(pg_temp.id('enquiry'));
select pg_temp.ok('replying stops the clock and finishes the call-backs', (select waiting_since is null from public.enquiry_inbox) and (select count(*) = 5 and bool_and(status = 'completed' and completed_at is not null) from public.tasks where lead_id = pg_temp.id('enquiry')));

reset role;
-- Past the hourly limit for one number
update public.lead_source_records set received_at = received_at - interval '2 hours' where lead_id = pg_temp.id('enquiry');
set role anon; select pg_temp.login(null);
select public.send_enquiry('asha-homes', 'Ravi', '9876543210', 'Still looking');
set role authenticated; select pg_temp.login('asha');
select pg_temp.ok('a new enquiry starts the clock again', (select waiting_since = last_enquiry_at and message = 'Still looking' from public.enquiry_inbox));
update public.tasks set status = 'completed' where lead_id = pg_temp.id('enquiry') and status = 'pending';
select pg_temp.ok('finishing the call-back task stops it too', (select waiting_since is null from public.enquiry_inbox));

-- From stage to sale
set role authenticated;
select pg_temp.login('bala');
insert into public.units (project_id, unit_number, asking_price) select id, u, 5000000 from public.projects, unnest(array['P-1','P-2']) u;
insert into ids select 'p1', id from public.units where unit_number = 'P-1';
with p as (insert into public.people (display_name) values ('Pipe One'), ('Pipe Two') returning id, display_name),
  l as (insert into public.leads (person_id, assigned_user_id) select id, 'bala' from p returning id, person_id)
insert into ids select 'lead ' || p.display_name, l.id from l join p on p.id = l.person_id;
create function pg_temp.stage(p text) returns uuid language sql as $$ select id from public.pipeline_stages where name = p $$;
select pg_temp.ok('a new lead has no deal yet', (select count(*) = 0 from public.deals where lead_id = pg_temp.id('lead Pipe One')));
update public.leads set status_id = pg_temp.stage('Qualified') where id in (pg_temp.id('lead Pipe One'), pg_temp.id('lead Pipe Two'));
select pg_temp.ok('a stage opens the deal', (select count(*) = 2 and bool_and(status = 'open' and owner_user_id = 'bala') from public.deals where lead_id in (pg_temp.id('lead Pipe One'), pg_temp.id('lead Pipe Two'))));
update public.deals set unit_id = pg_temp.id('p1') where lead_id in (pg_temp.id('lead Pipe One'), pg_temp.id('lead Pipe Two'));
select pg_temp.ok('the deal takes the price of the home, which stays available', (select bool_and(deal_value = 5000000) from public.deals where unit_id = pg_temp.id('p1')) and (select status = 'available' from public.units where id = pg_temp.id('p1')));
update public.deals set stage_id = pg_temp.stage('Booking') where lead_id = pg_temp.id('lead Pipe One');
select pg_temp.ok('booking reserves the home and moves the lead', (select status = 'reserved' from public.units where id = pg_temp.id('p1')) and (select status_id = pg_temp.stage('Booking') from public.leads where id = pg_temp.id('lead Pipe One')));
select pg_temp.refused('the same home booked twice', format('update public.leads set status_id = %L where id = %L', pg_temp.stage('Booking'), pg_temp.id('lead Pipe Two')));
select pg_temp.refused('a deal on a home of another agency', format('update public.deals set unit_id = %L where lead_id = %L', pg_temp.id('unit-A-101'), pg_temp.id('lead Pipe Two')));
update public.leads set status_id = pg_temp.stage('Won') where id = pg_temp.id('lead Pipe One');
select pg_temp.ok('won closes the lead and the deal, and the home is sold', (select status = 'sold' from public.units where id = pg_temp.id('p1'))
  and (select closed_at is not null from public.leads where id = pg_temp.id('lead Pipe One')) and (select status = 'won' and closed_at is not null from public.deals where lead_id = pg_temp.id('lead Pipe One'))
  and (select won_value = 5000000 and won_opportunities = 1 from public.agent_sales_performance where agent_id = 'bala'));
update public.leads set status_id = pg_temp.stage('Offer made') where id = pg_temp.id('lead Pipe One');
select pg_temp.ok('a sale that falls through opens everything again', (select status = 'available' from public.units where id = pg_temp.id('p1'))
  and (select closed_at is null from public.leads where id = pg_temp.id('lead Pipe One')) and (select status = 'open' and closed_at is null from public.deals where lead_id = pg_temp.id('lead Pipe One')));
insert into public.tasks (lead_id, assigned_to, task_type, title, scheduled_at) values (pg_temp.id('lead Pipe One'), 'bala', 'callback', 'due', now() - interval '1 hour');
select public.log_call(pg_temp.id('lead Pipe One'), 'connected', 'Wants a visit', now() + interval '1 day');
select pg_temp.ok('a logged call finishes the due call and plans the next', (select count(*) = 1 from public.calls where lead_id = pg_temp.id('lead Pipe One') and agent_id = 'bala')
  and (select count(*) filter (where status = 'completed') = 1 and count(*) filter (where status = 'pending' and task_type = 'followup') = 1 from public.tasks where lead_id = pg_temp.id('lead Pipe One')));
update public.deals set stage_id = pg_temp.stage('Lost'), lost_reason = 'Bought elsewhere' where lead_id = pg_temp.id('lead Pipe One');
select pg_temp.ok('lost closes the lead with its reason and cancels its calls', (select closed_at is not null and lost_reason = 'Bought elsewhere' from public.leads where id = pg_temp.id('lead Pipe One'))
  and (select count(*) = 0 from public.tasks where lead_id = pg_temp.id('lead Pipe One') and status = 'pending'));
insert into public.leads (person_id) select person_id from public.leads where id = pg_temp.id('lead Pipe One');
select pg_temp.refused('reopening a lead when the buyer has a newer one', format('update public.leads set status_id = null where id = %L', pg_temp.id('lead Pipe One')));
select pg_temp.ok('an import knows a number without +91', (select r->0->>'is_existing_person' = 'false' and r->1->>'is_existing_person' = 'true'
  from public.bulk_ingest_leads('[{"display_name":"Imp Ort","phone":"+91 90000 11111","temperature":"hot","assigned_user_id":"bala","budget_min":"100"},{"first_name":"Again","phone":"9000011111"}]') r));
select pg_temp.ok('and keeps temperature and owner', (select temperature = 'hot' and assigned_user_id = 'bala' from public.lead_dashboard where person_name = 'Imp Ort'));
select count(*) from public.bulk_ingest_leads('[{"display_name":"Repeat","phone":"9111100000","source_name":"First"},{"display_name":"Repeat","phone":"9111100000","source_name":"Second"}]');
select count(*) from public.bulk_ingest_leads('[{"display_name":"Repeat","phone":"+919111100000","source_name":"Third"}]');
select pg_temp.ok('a repeated buyer counts only under the first source', (select sum(leads) = 1 and sum(leads) filter (where source_name = 'First') = 1 from public.source_sales_performance where source_name in ('First', 'Second', 'Third')));
select public.update_my_profile('Bala R', '98450');
select pg_temp.login('asha');
select pg_temp.refused('another agency logs a call', format('select public.log_call(%L, ''connected'')', pg_temp.id('lead Pipe One')));
select pg_temp.ok('a profile change stays with its own user', (select bool_and(full_name <> 'Bala R') from public.users));

-- Site visits
select pg_temp.login('bala');
create function pg_temp.idle(who text) returns boolean language sql as $$ select exists (select 1 from public.buyers_without_next_step where buyer_name = who) $$;
with p as (insert into public.people (display_name) values ('Visit One'), ('Visit Two') returning id, display_name),
  l as (insert into public.leads (person_id, assigned_user_id) select id, 'bala' from p returning id, person_id)
insert into ids select 'lead ' || p.display_name, l.id from l join p on p.id = l.person_id;
insert into ids select 'p2', id from public.units where unit_number = 'P-2';
insert into ids values ('noon', ((now() at time zone 'Asia/Kolkata')::date + 3 + time '12:00') at time zone 'Asia/Kolkata');
create function pg_temp.noon() returns timestamptz language sql as $$ select v::timestamptz from ids where k = 'noon' $$;
select pg_temp.ok('a buyer with nothing planned is listed', pg_temp.idle('Visit One') and pg_temp.idle('Visit Two'));
insert into ids select 'visit', public.save_visit(pg_temp.id('lead Visit One'), pg_temp.noon(), 60, concat_ws(',', pg_temp.id('p1'), pg_temp.id('p2')), 'Main gate');
select pg_temp.ok('a visit is with the buyer''s agent and lists its homes', (select agent_id = 'bala' and unit_ids like '%,%' and homes like '%P-1%P-2%' and homes_for_buyer not like '%P-1%' from public.visit_list where id = pg_temp.id('visit')));
select pg_temp.ok('and no longer once a visit is booked', not pg_temp.idle('Visit One'));
select pg_temp.ok('booking moves the buyer to Site visit', (select status_id = pg_temp.stage('Site visit') from public.leads where id = pg_temp.id('lead Visit One')));
select pg_temp.ok('and reminds the agent at 6 pm the day before', (select scheduled_at = pg_temp.noon() - interval '18 hours' and status = 'pending' from public.tasks where visit_id = pg_temp.id('visit')));
select pg_temp.refused('a visit that overlaps', format('select public.save_visit(%L, %L)', pg_temp.id('lead Visit Two'), pg_temp.noon() + interval '30 minutes'));
select pg_temp.refused('a visit in the past', format('select public.save_visit(%L, now() - interval ''1 hour'')', pg_temp.id('lead Visit Two')));
select pg_temp.refused('a home of another agency', format('select public.save_visit(%L, %L, 60, %L)', pg_temp.id('lead Visit Two'), pg_temp.noon() + interval '5 hours', pg_temp.id('unit-A-101')));
insert into ids select 'visit2', public.save_visit(pg_temp.id('lead Visit Two'), pg_temp.noon() + interval '1 hour');
select pg_temp.ok('one that starts when the other ends is fine', pg_temp.id('visit2') is not null);
select pg_temp.refused('moving it into the other', format('select public.save_visit(%L, %L, 60, '''', null, null, %L)', pg_temp.id('lead Visit Two'), pg_temp.noon(), pg_temp.id('visit2')));
select public.save_visit(pg_temp.id('lead Visit One'), pg_temp.noon() + interval '1 day', 90, pg_temp.id('p2')::text, null, null, pg_temp.id('visit'));
select pg_temp.ok('a moved visit has one reminder, on the new day', (select count(*) = 1 and min(scheduled_at) = pg_temp.noon() + interval '6 hours' from public.tasks where visit_id = pg_temp.id('visit') and status = 'pending')
  and (select unit_ids = pg_temp.id('p2')::text from public.visit_list where id = pg_temp.id('visit')));
select pg_temp.refused('a result before the visit', format('select public.finish_visit(%L, ''done'')', pg_temp.id('visit')));
update public.site_visits set starts_at = now() - interval '2 hours' where id = pg_temp.id('visit');
select public.finish_visit(pg_temp.id('visit'), 'done', 'Liked the balcony');
select pg_temp.ok('a finished visit is recorded and followed up', (select status = 'done' from public.site_visits where id = pg_temp.id('visit'))
  and (select count(*) = 1 from public.property_interactions where lead_id = pg_temp.id('lead Visit One') and interaction_type = 'visited' and unit_id = pg_temp.id('p2'))
  and (select count(*) filter (where task_type = 'viewing_followup') = 1 and count(*) = 1 from public.tasks where visit_id = pg_temp.id('visit') and status = 'pending'));
select pg_temp.refused('finishing it twice', format('select public.finish_visit(%L, ''missed'')', pg_temp.id('visit')));
update public.leads set status_id = pg_temp.stage('Lost') where id = pg_temp.id('lead Visit Two');
select pg_temp.ok('nor is a lost buyer', not pg_temp.idle('Visit Two'));
select pg_temp.ok('a lost buyer has no visit or reminder left', (select status = 'cancelled' from public.site_visits where id = pg_temp.id('visit2')) and (select count(*) = 0 from public.tasks where visit_id = pg_temp.id('visit2') and status = 'pending'));
select pg_temp.refused('a visit for a closed buyer', format('select public.save_visit(%L, %L)', pg_temp.id('lead Visit Two'), pg_temp.noon() + interval '9 hours'));
select pg_temp.login('asha');
select pg_temp.ok('another agency sees none of these buyers', (select count(*) = 0 from public.buyers_without_next_step where buyer_name in ('Visit One', 'Visit Two', 'Pipe Two')));
select pg_temp.ok('another agency sees no visits', (select count(*) = 0 from public.visit_list) and (select count(*) = 0 from public.site_visits) and (select count(*) = 0 from public.site_visit_homes));
select pg_temp.refused('or books one', format('select public.save_visit(%L, %L)', pg_temp.id('lead Visit One'), pg_temp.noon()));
select pg_temp.refused('or finishes one', format('select public.finish_visit(%L, ''cancelled'')', pg_temp.id('visit')));
-- Asha's own buyer, then handed to Chetan
update public.users set is_active = true, role = 'agent' where id = 'chetan';
with p as (insert into public.people (display_name) values ('Handed') returning id), l as (insert into public.leads (person_id, assigned_user_id) select id, 'asha' from p returning id) insert into ids select 'handed', id from l;
insert into ids select 'visit3', public.save_visit(pg_temp.id('handed'), pg_temp.noon());
select pg_temp.login('chetan');
select pg_temp.ok('an agent does not see a colleague''s visit', (select count(*) = 0 from public.visit_list where id = pg_temp.id('visit3')));
select pg_temp.login('asha');
select public.reassign_lead(pg_temp.id('handed'), 'chetan');
select pg_temp.login('chetan');
select pg_temp.ok('the visit and its reminder go with the buyer', (select agent_id = 'chetan' from public.visit_list where id = pg_temp.id('visit3'))
  and (select count(*) = 1 from public.tasks where visit_id = pg_temp.id('visit3') and status = 'pending' and assigned_to = 'chetan'));

-- The full website: areas, questions, featured homes, floor plans, visit requests and owners
select pg_temp.login('asha');
update public.agency_sites set agent_name = 'Asha Demo', portrait = '00000000-0000-4000-8000-000000000001';
insert into public.site_areas (name, about) values ('Whitefield', 'Close to the offices.');
insert into public.site_questions (question, answer) values ('Do buyers pay a fee?', 'Ask us.');
select pg_temp.refused('the same area twice', $$insert into public.site_areas (name) values ('whitefield')$$);
insert into ids select 'site project', u.project_id from public.units u where u.id = pg_temp.id('unit-A-101');
update public.projects set amenities = '{Pool,Lift}', nearby = '{"Metro: 1.2 km"}' where id = pg_temp.id('site project');
select public.set_project_names(pg_temp.id('site project'), ' Hoodi  Circle ', 'Demo Builders');
select public.set_project_names(pg_temp.id('site project'), 'hoodi circle', 'demo builders');
select pg_temp.ok('an area or builder typed twice is added once', (select count(*) = 1 from public.locations where lower(name) = 'hoodi circle') and (select count(*) = 1 from public.developers where lower(name) = 'demo builders'));
update public.home_photos set kind = 'plan' where id = pg_temp.id('photo1');
update public.listings set is_featured = true where id = pg_temp.id('listing');
select pg_temp.login('bala');
select pg_temp.refused('another agency edits an area', $$update public.site_areas set about = 'x'$$);
select pg_temp.refused('another agency removes a question', 'delete from public.site_questions');
select pg_temp.refused('another agency moves a project', format('select public.set_project_names(%L, ''X'', '''')', pg_temp.id('site project')));
select pg_temp.login('chetan');
select pg_temp.refused('an agent edits the questions', $$update public.site_questions set answer = 'x'$$);
select pg_temp.login(null); set role anon;
select pg_temp.ok('a visitor sees the agent, areas, questions and project', (select s->>'agent_name' = 'Asha Demo' and s->'area_guides'->0->>'name' = 'Whitefield'
  and jsonb_array_length(s->'questions') = 1 and jsonb_array_length(s->'projects') = 1 and s->'projects'->0->'amenities' = '["Pool","Lift"]' and s->'projects'->0->>'locality' ilike 'hoodi circle' from public.agency_site('asha-homes') s));
select pg_temp.ok('a floor plan is apart from the photos', (select s->'homes'->0->'photos' = jsonb_build_array(pg_temp.id('photo2')) and s->'homes'->0->'plans' = jsonb_build_array(pg_temp.id('photo1')) from public.agency_site('asha-homes') s));
select pg_temp.ok('the full website still has no unit number, buyer or own price', (select s::text !~ 'A-101|A-102|Asha buyer|Draft home|9000000|tenant' from public.agency_site('asha-homes') s));
select pg_temp.refused('a visit request in the past', format('select public.request_visit(''asha-homes'', ''Nila'', ''9811100000'', %L, current_date - 2, ''morning'')', pg_temp.id('listing')));
select pg_temp.refused('a visit request at an unknown time', format('select public.request_visit(''asha-homes'', ''Nila'', ''9811100000'', %L, current_date + 2, ''night'')', pg_temp.id('listing')));
select public.request_visit('asha-homes', 'Nila', '9811100000', pg_temp.id('listing'), current_date + 2, 'morning', 'With my parents');
select public.send_owner_enquiry('asha-homes', 'Omkar', '98222 00000', 'let', '2 BHK flat', 'Hoodi');
select pg_temp.refused('an owner who wants something else', $$select public.send_owner_enquiry('asha-homes', 'Omkar', '9822200000', 'swap', '', '')$$);
select pg_temp.refused('a visitor reads the owners', 'select * from public.owner_enquiries');
select pg_temp.refused('a visitor reads the deleted photos', 'select * from public.photo_trash()');
reset role; set role authenticated;
select pg_temp.login('asha');
select pg_temp.ok('the visit request reaches the inbox', (select message like 'Would like to visit on %, in the morning.%With my parents' from public.enquiry_inbox where buyer_name = 'Nila'));
select pg_temp.ok('the owner is listed, with a task and no buyer', (select count(*) = 1 and min(assigned_to) = 'asha' from public.owner_enquiries)
  and exists (select 1 from public.tasks where title = 'Call Omkar, who wants to let a home') and not exists (select 1 from public.people where display_name = 'Omkar'));
update public.owner_enquiries set status = 'talking', notes = 'Called';
select pg_temp.refused('changing who the owner is', $$update public.owner_enquiries set phone = '1'$$);
select pg_temp.login('chetan');
select pg_temp.ok('an agent does not see the owners of others', (select count(*) = 0 from public.owner_enquiries));
select pg_temp.login('bala');
select pg_temp.ok('nor does another agency', (select count(*) = 0 from public.owner_enquiries));
select pg_temp.login('asha');
delete from public.home_photos where id = pg_temp.id('photo1');
update public.agency_sites set portrait = null;
select pg_temp.ok('a deleted photo and an old portrait wait for the clean-up', (select count(*) = 2 from public.photo_trash()));
select pg_temp.login('bala');
select pg_temp.ok('another agency does not see them', (select count(*) = 0 from public.photo_trash()));
select public.empty_photo_trash(pg_temp.id('photo1')::text);
select pg_temp.login('asha');
select pg_temp.ok('or empty them', (select count(*) = 2 from public.photo_trash()));
select public.empty_photo_trash((select string_agg(x::text, ',') from public.photo_trash() x));
select pg_temp.ok('the owner of the photos can', (select count(*) = 0 from public.photo_trash()));
reset role;
select pg_temp.ok('an owner''s enquiry alerts too', (select count(*) = 1 from private.enquiry_alerts where owner_id is not null));

-- An address that changes
set role authenticated; select pg_temp.login('bala');
select pg_temp.refused('a website at the sign-in address', $$update public.agency_sites set slug = 'sign-in'$$);
update public.agency_sites set slug = 'bala-homes';
select pg_temp.ok('the old address leads to the new one', public.agency_moved('Bala-Realty') = 'bala-homes' and public.agency_moved('bala-homes') is null);
select pg_temp.refused('reading the list of old addresses', 'select 1 from private.old_addresses');
select pg_temp.login('asha');
select pg_temp.refused('taking an address another agency used before', $$update public.agency_sites set slug = 'bala-realty'$$);
select pg_temp.login('bala');
update public.agency_sites set slug = 'bala-realty';
select pg_temp.ok('and it can be taken back', public.agency_moved('bala-homes') = 'bala-realty' and public.agency_moved('bala-realty') is null);

-- New projects without a home of the agency's own
set role authenticated; select pg_temp.login('asha');
insert into public.projects (name, slug, property_type, property_category, status, city) values ('Shown Towers', 'shown-towers', 'apartment', 'primary_sale', 'launched', 'Bengaluru'), ('Kept Towers', 'kept-towers', 'apartment', 'primary_sale', 'launched', 'Bengaluru');
insert into public.project_configurations (project_id, configuration_name, bedrooms, super_builtup_area_min, price_min) select id, '3 BHK', 3, 1900, 21234567 from public.projects where slug in ('shown-towers', 'kept-towers');
insert into public.project_configurations (project_id, configuration_name, bedrooms, price_min) values (pg_temp.id('site project'), '9 BHK', 9, 98765432);
update public.projects set on_website = true where slug = 'shown-towers';
update public.agency_sites set theme = 'green', instagram = 'asha.homes', logo = '00000000-0000-4000-8000-000000000002', cover = '00000000-0000-4000-8000-000000000003', cover_concept = true;
select pg_temp.refused('an Instagram name that is a link', $$update public.agency_sites set instagram = 'https://x.test/a'$$);
insert into ids select 'concept', gen_random_uuid();
insert into ids select 'shown', id from public.projects where slug = 'shown-towers';
insert into public.project_photos (id, project_id, kind) select pg_temp.id('concept'), id, 'concept' from public.projects where slug = 'shown-towers';
insert into public.project_photos (project_id) select id from public.projects where slug = 'kept-towers';
select pg_temp.login('bala');
select pg_temp.ok('another agency sees no project pictures', (select count(*) = 0 from public.project_photos));
select pg_temp.refused('another agency adds a project picture', format('insert into public.project_photos (project_id) values (%L)', pg_temp.id('shown')));
select pg_temp.refused('another agency deletes a project', $$delete from public.projects where slug = 'kept-towers'$$);
select pg_temp.refused('another agency shows a project', $$update public.projects set on_website = true where slug = 'kept-towers'$$);
select pg_temp.login(null); set role anon;
select pg_temp.ok('a visitor sees the chosen project with its sizes and prices', (select x->'configurations'->0->>'price' = '21234567' from public.agency_site('asha-homes') s, jsonb_array_elements(s->'projects') x where x->>'slug' = 'shown-towers'));
select pg_temp.ok('and its picture, marked as computer-made', (select x->'photos' = jsonb_build_array(jsonb_build_object('id', pg_temp.id('concept'), 'concept', true)) from public.agency_site('asha-homes') s, jsonb_array_elements(s->'projects') x where x->>'slug' = 'shown-towers'));
select pg_temp.ok('but no other project, and no prices of one that only has a home', public.agency_site('asha-homes')::text !~ 'Kept Towers|98765432');
select pg_temp.ok('search engines get the chosen project', (select x->'projects' = '["shown-towers"]' from jsonb_array_elements(public.published_agencies()) x where x->>'slug' = 'asha-homes'));
reset role; set role authenticated; select pg_temp.login('asha');
update public.projects set status = 'sold_out' where slug = 'shown-towers';
select pg_temp.ok('a sold out project leaves the website', public.agency_site('asha-homes')::text !~ 'Shown Towers');
select pg_temp.ok('a visitor learns that the top picture is computer-made', (public.agency_site('asha-homes')->>'cover_concept')::boolean and public.agency_site('asha-homes')->>'cover' is not null);
update public.agency_sites set logo = null, cover = null;
delete from public.project_photos where id = pg_temp.id('concept');
select pg_temp.ok('an old logo, top picture and project picture wait for the clean-up', (select count(*) = 3 from public.photo_trash()));
select public.empty_photo_trash((select string_agg(x::text, ',') from public.photo_trash() x));
delete from public.projects where slug = 'kept-towers';
select pg_temp.ok('a deleted project takes its sizes along, and its pictures wait for the clean-up', (select count(*) = 0 from public.project_configurations c where not exists (select 1 from public.projects p where p.id = c.project_id)) and (select count(*) = 0 from public.project_photos) and (select count(*) = 1 from public.photo_trash()));
select public.empty_photo_trash((select string_agg(x::text, ',') from public.photo_trash() x));

-- What search engines get
set role anon;
select pg_temp.ok('the list has the pages that are online', (select bool_and(jsonb_array_length(x->'homes') = jsonb_array_length(public.agency_site(x->>'slug')->'homes')) and count(*) > 0 from jsonb_array_elements(public.published_agencies()) x));
select pg_temp.ok('and nothing private', public.published_agencies()::text !~ 'A-101|A-102|Asha buyer|Draft home|tenant');
reset role;
begin;
update public.agency_sites set is_published = false;
select pg_temp.ok('a website taken offline leaves the list', public.published_agencies() = '[]');
rollback;

reset role;
select pg_temp.ok('row security is on for every table', not exists (select 1 from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity));
