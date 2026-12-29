-- Jaagta Real Estate: a buyer counts once in the source report, under the
-- source that brought them first. Later enquiries and repeated import rows stay
-- on the buyer's record, but no longer share in the sale.
create or replace view public.source_sales_performance with (security_invoker = true) as
select s.tenant_id, s.name as source_name, s.platform,
  count(l.id) as leads, count(l.id) filter (where l.temperature = 'hot') as hot_leads, count(l.status_id) as staged_leads,
  count(d.id) as opportunities, count(d.id) filter (where d.status = 'won') as won_opportunities,
  coalesce(sum(d.deal_value) filter (where d.status = 'won'), 0) as won_value
from public.lead_sources s
left join (
  select distinct on (x.lead_id) x.lead_id, x.source_id
  from public.lead_source_records x join public.leads y on y.id = x.lead_id join public.lead_sources z on z.id = x.source_id
  -- Rows of one import share a time; the buyer then keeps the source they were added with
  order by x.lead_id, x.received_at, (z.name = y.metadata->>'source') desc nulls last, x.id) r on r.source_id = s.id
left join public.leads l on l.id = r.lead_id left join public.deals d on d.lead_id = l.id
group by s.id;
