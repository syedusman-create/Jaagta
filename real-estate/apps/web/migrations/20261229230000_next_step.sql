-- Jaagta Real Estate: open buyers nobody has planned anything for, so none is forgotten.
create view public.buyers_without_next_step with (security_invoker = true) as
select l.id as lead_id, l.tenant_id, p.display_name as buyer_name,
  (select f.phone_number from public.person_phones f where f.person_id = p.id order by f.is_primary desc, f.created_at limit 1) as phone,
  l.temperature, a.full_name as agent_name, l.last_contact_at, l.created_at
from public.leads l join public.people p on p.id = l.person_id left join public.users a on a.id = l.assigned_user_id
where l.closed_at is null
  and not exists (select 1 from public.tasks t where t.lead_id = l.id and t.status in ('pending', 'in_progress'))
  and not exists (select 1 from public.site_visits v where v.lead_id = l.id and v.status = 'booked');
revoke all on public.buyers_without_next_step from anon, authenticated;
grant select on public.buyers_without_next_step to authenticated;
