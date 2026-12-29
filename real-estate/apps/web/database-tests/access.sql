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

set role authenticated;

-- Joining
select pg_temp.login('asha');
select public.create_agency('Asha Homes', 'Asha');
select pg_temp.refused('a second agency for the same person', $$select public.create_agency('Again', 'Asha')$$);
select pg_temp.ok('starts with a pipeline of six stages', (select count(*) = 6 from public.pipeline_stages));
insert into public.team_invites (full_name, role) values ('Chetan', 'agent');
insert into ids select 'code', code from public.team_invites;
insert into ids select 'tenant', public.crm_current_tenant_id();
select pg_temp.login('bala');
select public.create_agency('Bala Realty', 'Bala');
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
  and (select sum(leads) = 2 from public.agent_sales_performance) and (select sum(opportunities) = 1 from public.sales_funnel_performance));
update public.users set role = 'manager' where id = 'chetan';
select pg_temp.login('chetan');
select pg_temp.refused('a manager makes themselves admin', $$update public.users set role = 'admin' where id = 'chetan'$$);
select pg_temp.refused('a manager invites an admin', $$insert into public.team_invites (full_name, role) values ('x', 'admin')$$);
select pg_temp.login('asha');
update public.users set is_active = false where id = 'chetan';
select pg_temp.login('chetan');
select pg_temp.ok('switched-off member sees nothing', (select count(*) = 0 from public.leads) and (select count(*) = 0 from public.units) and (select count(*) = 1 from public.users));

-- Signed out
select pg_temp.login(null);
set role anon;
do $$ declare t record; begin
  for t in select relname from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r','v') loop
    perform pg_temp.ok('signed out cannot read ' || t.relname, not has_table_privilege('anon', format('public.%I', t.relname), 'select,insert,update,delete'));
  end loop;
end $$;
select pg_temp.refused('signed out creates an agency', $$select public.create_agency('x', 'x')$$);
select pg_temp.refused('a used invite shows nothing', format('select * from public.invite_details(%L)', (select v from ids where k = 'code')));

reset role;
select pg_temp.ok('row security is on for every table', not exists (select 1 from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity));
