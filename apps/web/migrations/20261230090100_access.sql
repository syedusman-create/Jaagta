-- Jaagta Clinics: who can see and change what.
--
-- Owners see everything in their practice. A professional sees the patients they
-- treat or added. Reception sees every patient and visit, but no visit notes.
-- Visits and plans change only through functions, which check the times.

create function public.my_practice() returns uuid
language sql stable security definer set search_path = '' as $$
  select m.practice_id from public.members m join public.practices p on p.id = m.practice_id
  where m.id = (select auth.uid()) and m.is_active and p.is_active
$$;
create function public.my_role() returns text
language sql stable security definer set search_path = '' as $$
  select m.role from public.members m join public.practices p on p.id = m.practice_id
  where m.id = (select auth.uid()) and m.is_active and p.is_active
$$;
create function public.my_professional() returns uuid
language sql stable security definer set search_path = '' as $$
  select p.id from public.professionals p where p.member_id = (select auth.uid()) and p.practice_id = (select public.my_practice())
$$;
create function public.is_platform_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_admins where user_id = (select auth.uid()))
$$;
create function public.can_see_patient(p_patient uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.patients p where p.id = p_patient and p.practice_id = (select public.my_practice())
      and ((select public.my_role()) in ('owner','reception') or p.created_by = (select auth.uid())
        or exists (select 1 from public.visits v where v.patient_id = p.id and v.professional_id = (select public.my_professional()))
        or exists (select 1 from public.plans l where l.patient_id = p.id and l.professional_id = (select public.my_professional()))))
$$;

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

create policy practices_select on public.practices for select to authenticated using (id = (select public.my_practice()));
create policy practices_update on public.practices for update to authenticated
  using (id = (select public.my_practice()) and (select public.my_role()) = 'owner') with check (id = (select public.my_practice()));
grant select on public.practices to authenticated;
grant update (slug, name, about, phone, clinic_address, home_areas, upi_id, travel_minutes, notice_hours, late_hours) on public.practices to authenticated;

create policy members_select on public.members for select to authenticated using (id = (select auth.uid()) or practice_id = (select public.my_practice()));
create policy members_update on public.members for update to authenticated
  using (practice_id = (select public.my_practice()) and (select public.my_role()) = 'owner') with check (practice_id = (select public.my_practice()));
grant select on public.members to authenticated;
grant update (full_name, phone, role, is_active) on public.members to authenticated;

create policy professionals_select on public.professionals for select to authenticated using (practice_id = (select public.my_practice()));
create policy professionals_insert on public.professionals for insert to authenticated
  with check (practice_id = (select public.my_practice()) and (select public.my_role()) = 'owner');
create policy professionals_update on public.professionals for update to authenticated
  using (practice_id = (select public.my_practice()) and ((select public.my_role()) = 'owner' or member_id = (select auth.uid())))
  with check (practice_id = (select public.my_practice()));
grant select on public.professionals to authenticated;
grant insert (practice_id, name, title, qualifications, registration, practising_since, languages, treats) on public.professionals to authenticated;
grant update (name, title, qualifications, registration, practising_since, languages, treats, is_active) on public.professionals to authenticated;

create policy services_select on public.services for select to authenticated using (practice_id = (select public.my_practice()));
create policy services_change on public.services for all to authenticated
  using (practice_id = (select public.my_practice()) and (select public.my_role()) = 'owner')
  with check (practice_id = (select public.my_practice()) and (select public.my_role()) = 'owner');
grant select, insert, update, delete on public.services to authenticated;

-- Hours and days off: the owner, reception for days off, and each professional their own
create policy hours_select on public.hours for select to authenticated using (practice_id = (select public.my_practice()));
create policy hours_change on public.hours for all to authenticated
  using (practice_id = (select public.my_practice()) and ((select public.my_role()) = 'owner' or professional_id = (select public.my_professional())))
  with check (practice_id = (select public.my_practice()) and ((select public.my_role()) = 'owner' or professional_id = (select public.my_professional())));
grant select, insert, delete on public.hours to authenticated;
create policy time_off_select on public.time_off for select to authenticated using (practice_id = (select public.my_practice()));
create policy time_off_change on public.time_off for all to authenticated
  using (practice_id = (select public.my_practice()) and ((select public.my_role()) in ('owner','reception') or professional_id = (select public.my_professional())))
  with check (practice_id = (select public.my_practice()) and ((select public.my_role()) in ('owner','reception') or professional_id = (select public.my_professional())));
grant select, insert, delete on public.time_off to authenticated;

create policy patients_select on public.patients for select to authenticated
  using (practice_id = (select public.my_practice()) and (created_by = (select auth.uid()) or public.can_see_patient(id)));
create policy patients_insert on public.patients for insert to authenticated
  with check (practice_id = (select public.my_practice()) and created_by = (select auth.uid()));
create policy patients_update on public.patients for update to authenticated
  using (practice_id = (select public.my_practice()) and public.can_see_patient(id)) with check (practice_id = (select public.my_practice()));
grant select on public.patients to authenticated;
grant insert (practice_id, name, phone, address, area, home_notes, created_by) on public.patients to authenticated;
grant update (name, phone, address, area, home_notes) on public.patients to authenticated;

create policy plans_select on public.plans for select to authenticated
  using (practice_id = (select public.my_practice()) and public.can_see_patient(patient_id));
create policy visits_select on public.visits for select to authenticated
  using (practice_id = (select public.my_practice()) and public.can_see_patient(patient_id));
grant select on public.plans to authenticated;
-- Everything but the code, which only the patient's page shows
grant select (id, practice_id, patient_id, professional_id, plan_id, number, title, reason, place, minutes, fee, starts_at, status, booked_online, started_at, code_matched, paid_at, paid_by, created_at) on public.visits to authenticated;

create policy visit_notes_select on public.visit_notes for select to authenticated
  using (practice_id = (select public.my_practice()) and (select public.my_role()) in ('owner','professional')
    and visit_id in (select v.id from public.visits v));
grant select on public.visit_notes to authenticated;

create policy updates_select on public.updates for select to authenticated
  using (practice_id = (select public.my_practice()) and public.can_see_patient(patient_id));
create policy updates_update on public.updates for update to authenticated
  using (practice_id = (select public.my_practice()) and public.can_see_patient(patient_id)) with check (practice_id = (select public.my_practice()));
grant select, update (seen_at) on public.updates to authenticated;

create policy practice_invites_all on public.practice_invites for all to authenticated
  using ((select public.is_platform_admin())) with check ((select public.is_platform_admin()));
grant select, delete, insert (practice_name) on public.practice_invites to authenticated;
create policy team_invites_all on public.team_invites for all to authenticated
  using (practice_id = (select public.my_practice()) and (select public.my_role()) = 'owner')
  with check (practice_id = (select public.my_practice()) and (select public.my_role()) = 'owner');
grant select, delete, insert (practice_id, full_name, role) on public.team_invites to authenticated;

revoke execute on function public.my_practice(), public.my_role(), public.my_professional(), public.is_platform_admin(), public.can_see_patient(uuid) from public, anon;
grant execute on function public.my_practice(), public.my_role(), public.my_professional(), public.is_platform_admin(), public.can_see_patient(uuid) to authenticated;

-- A practice always keeps one owner who can sign in
create function private.keep_an_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'owner' and old.is_active and not (new.role = 'owner' and new.is_active) then
    perform 1 from public.practices where id = old.practice_id for update;
    if not exists (select 1 from public.members m where m.practice_id = old.practice_id and m.id <> old.id and m.role = 'owner' and m.is_active) then
      raise exception 'A practice needs at least one owner.';
    end if;
  end if;
  return new;
end $$;
create trigger keep_an_owner before update on public.members for each row execute function private.keep_an_owner();
