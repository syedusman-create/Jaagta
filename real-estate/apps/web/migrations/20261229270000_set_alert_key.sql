-- Jaagta Real Estate: setting the key for alerts. Admin access goes through the data
-- API, which can't reach the private schema, so it needs a function. For nobody else.
create function public.set_alert_key(p_sha256 text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_sha256 is null or p_sha256 !~ '^[0-9a-f]{64}$' then raise exception 'Give the SHA-256 of the key, as 64 hex characters.'; end if;
  insert into private.alert_key (sha256) values (p_sha256) on conflict (only_one) do update set sha256 = excluded.sha256;
end $$;
revoke execute on function public.set_alert_key(text) from public, anon, authenticated;
grant execute on function public.set_alert_key(text) to service_role;
