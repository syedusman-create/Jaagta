-- Jaagta Real Estate: one inbox for buyers who contacted the agency.
--
-- One row for each lead with an enquiry. waiting_since is the first enquiry
-- nobody has answered yet, and is empty once the agent has replied. Imported
-- lists are not enquiries, so they stay out.
create view public.enquiry_inbox with (security_invoker = true) as
select l.tenant_id, l.id as lead_id, l.assigned_user_id, a.full_name as assigned_to, l.last_contact_at,
  p.display_name as buyer_name,
  coalesce((select f.phone_number from public.person_phones f where f.person_id = p.id order by f.is_primary desc, f.created_at limit 1), last.raw_payload->>'phone') as phone,
  last.source_name, last.raw_payload->>'home' as home, last.raw_payload->>'message' as message, last.received_at as last_enquiry_at,
  (select count(*) from public.lead_source_records r join public.lead_sources s on s.id = r.source_id
    where r.lead_id = l.id and s.source_type <> 'import') as enquiries,
  (select min(r.received_at) from public.lead_source_records r join public.lead_sources s on s.id = r.source_id
    where r.lead_id = l.id and s.source_type <> 'import' and (l.last_contact_at is null or r.received_at > l.last_contact_at)) as waiting_since
from public.leads l
join public.people p on p.id = l.person_id
left join public.users a on a.id = l.assigned_user_id
cross join lateral (
  select r.raw_payload, r.received_at, s.name as source_name from public.lead_source_records r join public.lead_sources s on s.id = r.source_id
  where r.lead_id = l.id and s.source_type <> 'import' order by r.received_at desc limit 1) last;
revoke all on public.enquiry_inbox from anon, authenticated;
grant select on public.enquiry_inbox to authenticated;

-- Finishing a call or a call-back counts as contacting the buyer.
create function private.task_contacted() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.leads set first_contact_at = coalesce(first_contact_at, now()), last_contact_at = now()
  where id = new.lead_id and tenant_id = new.tenant_id;
  return null;
end $$;
create trigger task_contacted after update of status on public.tasks for each row
  when (new.status = 'completed' and old.status <> 'completed' and new.lead_id is not null and new.task_type in ('call', 'callback'))
  execute function private.task_contacted();

-- The agent replied outside the app: stop the clock and finish the call-backs that were due.
create function public.mark_enquiry_replied(p_lead_id uuid) returns void
language plpgsql set search_path = '' as $$
begin
  update public.leads set first_contact_at = coalesce(first_contact_at, now()), last_contact_at = now() where id = p_lead_id;
  if not found then raise exception 'You can only answer your own enquiries.'; end if;
  update public.tasks set status = 'completed', completed_at = now()
  where lead_id = p_lead_id and task_type = 'callback' and status in ('pending', 'in_progress') and scheduled_at <= now();
end $$;
revoke execute on function private.task_contacted(), public.mark_enquiry_replied(uuid) from public, anon;
grant execute on function public.mark_enquiry_replied(uuid) to authenticated;
