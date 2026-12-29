-- Jaagta Real Estate: who can see and change what.
--
-- Managers (admin, manager, team_lead) see everything in their own tenant.
-- Agents and brokers see the tenant's homes, their own leads, and only the
-- buyers they added or are working with.

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;

-- Tenant, team, invites
create policy tenants_select on public.tenants for select to authenticated using (id = (select public.crm_current_tenant_id()));
create policy tenants_update on public.tenants for update to authenticated
  using (id = (select public.crm_current_tenant_id()) and (select public.crm_current_user_role()) = 'admin')
  with check (id = (select public.crm_current_tenant_id()));
grant update (name) on public.tenants to authenticated;

create policy workspaces_select on public.workspaces for select to authenticated using (tenant_id = (select public.crm_current_tenant_id()));

create policy users_select on public.users for select to authenticated
  using (id = (select auth.uid()) or tenant_id = (select public.crm_current_tenant_id()));
create policy users_update on public.users for update to authenticated
  using (tenant_id = (select public.crm_current_tenant_id()) and (select public.crm_can_manage_tenant()))
  with check (tenant_id = (select public.crm_current_tenant_id()));
grant update (full_name, email, phone, role, is_active, workspace_id, updated_at) on public.users to authenticated;

create policy team_invites_select on public.team_invites for select to authenticated
  using (tenant_id = (select public.crm_current_tenant_id()) and (select public.crm_can_manage_tenant())
    and (role <> 'admin' or (select public.crm_current_user_role()) = 'admin'));
create policy team_invites_insert on public.team_invites for insert to authenticated
  with check (tenant_id = (select public.crm_current_tenant_id()) and (select public.crm_can_manage_tenant())
    and (role <> 'admin' or (select public.crm_current_user_role()) = 'admin'));
create policy team_invites_delete on public.team_invites for delete to authenticated
  using (tenant_id = (select public.crm_current_tenant_id()) and (select public.crm_can_manage_tenant()));
grant insert (full_name, email, phone, role), delete on public.team_invites to authenticated;

-- Homes and set-up: everyone in the tenant reads, managers change
do $$
declare t text;
begin
  foreach t in array array['pipelines','pipeline_stages','locations','developers','projects','project_phases','project_towers','project_configurations','units','listings','lead_sources'] loop
    execute format('create policy %1$s_select on public.%1$I for select to authenticated using (tenant_id = (select public.crm_current_tenant_id()))', t);
    execute format('create policy %1$s_insert on public.%1$I for insert to authenticated with check (tenant_id = (select public.crm_current_tenant_id()) and (select public.crm_can_manage_tenant()))', t);
    execute format('create policy %1$s_update on public.%1$I for update to authenticated using (tenant_id = (select public.crm_current_tenant_id()) and (select public.crm_can_manage_tenant())) with check (tenant_id = (select public.crm_current_tenant_id()))', t);
    execute format('create policy %1$s_delete on public.%1$I for delete to authenticated using (tenant_id = (select public.crm_current_tenant_id()) and (select public.crm_can_manage_tenant()))', t);
    execute format('grant insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Leads
create policy leads_select on public.leads for select to authenticated
  using (tenant_id = (select public.crm_current_tenant_id())
    and (assigned_user_id = (select auth.uid()) or (select public.crm_can_manage_tenant())));
create policy leads_insert on public.leads for insert to authenticated
  with check (tenant_id = (select public.crm_current_tenant_id())
    and (assigned_user_id = (select auth.uid()) or (select public.crm_can_manage_tenant())));
create policy leads_update on public.leads for update to authenticated
  using (tenant_id = (select public.crm_current_tenant_id())
    and (assigned_user_id = (select auth.uid()) or (select public.crm_can_manage_tenant())))
  with check (tenant_id = (select public.crm_current_tenant_id())
    and (assigned_user_id = (select auth.uid()) or (select public.crm_can_manage_tenant())));
create policy leads_delete on public.leads for delete to authenticated
  using (tenant_id = (select public.crm_current_tenant_id()) and (select public.crm_can_manage_tenant()));
grant insert, update, delete on public.leads to authenticated;

-- Buyers: managers all; agents those they added or have a lead with.
-- "select id from public.leads" already returns only the caller's own leads.
create policy people_select on public.people for select to authenticated
  using (tenant_id = (select public.crm_current_tenant_id())
    and ((select public.crm_can_manage_tenant()) or created_by = (select auth.uid())
      or id in (select l.person_id from public.leads l)));
create policy people_insert on public.people for insert to authenticated
  with check (tenant_id = (select public.crm_current_tenant_id()) and created_by = (select auth.uid()));
create policy people_update on public.people for update to authenticated
  using (tenant_id = (select public.crm_current_tenant_id())
    and ((select public.crm_can_manage_tenant()) or created_by = (select auth.uid())
      or id in (select l.person_id from public.leads l)))
  with check (tenant_id = (select public.crm_current_tenant_id()));
create policy people_delete on public.people for delete to authenticated
  using (tenant_id = (select public.crm_current_tenant_id()) and (select public.crm_can_manage_tenant()));
grant insert, delete on public.people to authenticated;
grant update (first_name, last_name, display_name, occupation, company_name, preferred_language, notes, status, workspace_id, merged_into_person_id, updated_at) on public.people to authenticated;

do $$
declare t text;
begin
  -- Follow the buyer they belong to
  foreach t in array array['person_phones','person_emails'] loop
    execute format('create policy %1$s_all on public.%1$I for all to authenticated using (tenant_id = (select public.crm_current_tenant_id()) and person_id in (select p.id from public.people p)) with check (tenant_id = (select public.crm_current_tenant_id()) and person_id in (select p.id from public.people p))', t);
    execute format('grant insert, update, delete on public.%I to authenticated', t);
  end loop;
  -- Follow the lead they belong to
  foreach t in array array['requirements','calls','recommendation_runs'] loop
    execute format('create policy %1$s_all on public.%1$I for all to authenticated using (tenant_id = (select public.crm_current_tenant_id()) and lead_id in (select l.id from public.leads l)) with check (tenant_id = (select public.crm_current_tenant_id()) and lead_id in (select l.id from public.leads l))', t);
    execute format('grant insert, update, delete on public.%I to authenticated', t);
  end loop;
  -- Written by triggers or by an import; read-only here
  foreach t in array array['lead_assignments','lead_status_history','lead_source_records'] loop
    execute format('create policy %1$s_select on public.%1$I for select to authenticated using (tenant_id = (select public.crm_current_tenant_id()) and lead_id in (select l.id from public.leads l))', t);
  end loop;
end $$;

create policy lead_source_records_insert on public.lead_source_records for insert to authenticated
  with check (tenant_id = (select public.crm_current_tenant_id()) and (select public.crm_can_manage_tenant()));
grant insert on public.lead_source_records to authenticated;

create policy requirement_locations_all on public.requirement_locations for all to authenticated
  using (tenant_id = (select public.crm_current_tenant_id()) and requirement_id in (select r.id from public.requirements r))
  with check (tenant_id = (select public.crm_current_tenant_id()) and requirement_id in (select r.id from public.requirements r));
grant insert, update, delete on public.requirement_locations to authenticated;

create policy recommendation_results_all on public.recommendation_results for all to authenticated
  using (tenant_id = (select public.crm_current_tenant_id()) and recommendation_run_id in (select r.id from public.recommendation_runs r))
  with check (tenant_id = (select public.crm_current_tenant_id()) and recommendation_run_id in (select r.id from public.recommendation_runs r));
grant insert, update, delete on public.recommendation_results to authenticated;

create policy tasks_all on public.tasks for all to authenticated
  using (tenant_id = (select public.crm_current_tenant_id())
    and ((select public.crm_can_manage_tenant()) or assigned_to = (select auth.uid()) or lead_id in (select l.id from public.leads l)))
  with check (tenant_id = (select public.crm_current_tenant_id())
    and ((select public.crm_can_manage_tenant()) or assigned_to = (select auth.uid()) or lead_id in (select l.id from public.leads l)));
grant insert, update, delete on public.tasks to authenticated;

create policy deals_all on public.deals for all to authenticated
  using (tenant_id = (select public.crm_current_tenant_id())
    and ((select public.crm_can_manage_tenant()) or owner_user_id = (select auth.uid()) or lead_id in (select l.id from public.leads l)))
  with check (tenant_id = (select public.crm_current_tenant_id())
    and ((select public.crm_can_manage_tenant()) or owner_user_id = (select auth.uid()) or lead_id in (select l.id from public.leads l)));
grant insert, update on public.deals to authenticated;

-- What was sent to a buyer: a record, so it can be added but not rewritten
do $$
declare t text;
begin
  foreach t in array array['communication_shares','property_interactions'] loop
    execute format('create policy %1$s_select on public.%1$I for select to authenticated using (tenant_id = (select public.crm_current_tenant_id()) and ((select public.crm_can_manage_tenant()) or agent_id = (select auth.uid()) or lead_id in (select l.id from public.leads l)))', t);
    execute format('create policy %1$s_insert on public.%1$I for insert to authenticated with check (tenant_id = (select public.crm_current_tenant_id()) and agent_id = (select auth.uid()) and person_id in (select p.id from public.people p))', t);
    execute format('grant insert on public.%I to authenticated', t);
  end loop;
end $$;
create policy communication_share_items_select on public.communication_share_items for select to authenticated
  using (tenant_id = (select public.crm_current_tenant_id()) and share_id in (select s.id from public.communication_shares s));
create policy communication_share_items_insert on public.communication_share_items for insert to authenticated
  with check (tenant_id = (select public.crm_current_tenant_id()) and share_id in (select s.id from public.communication_shares s));
grant insert on public.communication_share_items to authenticated;

create policy crm_import_jobs_all on public.crm_import_jobs for all to authenticated
  using (tenant_id = (select public.crm_current_tenant_id()) and (select public.crm_can_manage_tenant()))
  with check (tenant_id = (select public.crm_current_tenant_id()) and (select public.crm_can_manage_tenant()));
grant insert, update on public.crm_import_jobs to authenticated;
