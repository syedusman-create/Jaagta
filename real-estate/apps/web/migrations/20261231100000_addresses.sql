-- Addresses: names nobody can take, and old addresses that lead to the new one.

create function private.reserved_address(p_slug text) returns boolean
language sql immutable set search_path = '' as $$
  select p_slug in ('about','account','admin','alerts','api','app','assets','auth','blog','clinic','clinics','contact','dashboard','demo','favicon','help','home','homes','icon','icons',
    'invite','jaagta','join','legal','llms','login','logout','manifest','photos','pictures','pricing','privacy','products','public','real-estate','realestate','robots','settings',
    'sign-in','sign-up','signin','signup','site','sitemap','start','static','status','support','terms','unauthorized','visits','welcome','www')
$$;
-- Checked whenever an address is chosen, so a agency that already has one of these keeps it
create function private.check_address() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.slug = old.slug then return new; end if;
  if private.reserved_address(new.slug) then
    raise exception using errcode = '23514', message = 'This slug is reserved';
  end if;
  if exists (select 1 from private.old_addresses o where o.slug = new.slug and o.tenant_id <> new.tenant_id) then
    raise exception using errcode = '23505', message = 'This slug belonged to another agency';
  end if;
  delete from private.old_addresses where slug = new.slug;
  -- Only an address that visitors and search engines could have seen
  if tg_op = 'UPDATE' and old.is_published then
    insert into private.old_addresses (slug, tenant_id) values (old.slug, old.tenant_id);
  end if;
  return new;
end $$;

create table private.old_addresses (
  slug text primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index on private.old_addresses (tenant_id);
revoke all on private.old_addresses from public, anon, authenticated;
create trigger check_address before insert or update of slug on public.agency_sites for each row execute function private.check_address();
revoke execute on function private.reserved_address(text), private.check_address() from public, anon, authenticated;

-- Where a agency that used this address before is now
create function public.agency_moved(p_slug text) returns text
language sql stable security definer set search_path = '' as $$
  select s.slug from private.old_addresses o join public.agency_sites s on s.tenant_id = o.tenant_id join public.tenants t on t.id = s.tenant_id and t.is_active
  where o.slug = lower(p_slug) and s.is_published
$$;
revoke execute on function public.agency_moved(text) from public;
grant execute on function public.agency_moved(text) to anon, authenticated;
