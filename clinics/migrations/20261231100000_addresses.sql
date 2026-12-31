-- Addresses: names nobody can take, and old addresses that lead to the new one.

create function private.reserved_address(p_slug text) returns boolean
language sql immutable set search_path = '' as $$
  select p_slug in ('about','account','admin','alerts','api','app','assets','auth','blog','clinic','clinics','contact','dashboard','demo','favicon','help','home','homes','icon','icons',
    'invite','jaagta','join','legal','llms','login','logout','manifest','photos','pictures','pricing','privacy','products','public','real-estate','realestate','robots','settings',
    'sign-in','sign-up','signin','signup','site','sitemap','start','static','status','support','terms','unauthorized','visits','welcome','www')
$$;
-- Checked whenever an address is chosen, so a clinic that already has one of these keeps it
create function private.check_address() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.slug = old.slug then return new; end if;
  if private.reserved_address(new.slug) then
    raise exception using errcode = '23514', message = 'This slug is reserved';
  end if;
  if exists (select 1 from private.old_addresses o where o.slug = new.slug and o.practice_id <> new.id) then
    raise exception using errcode = '23505', message = 'This slug belonged to another clinic';
  end if;
  delete from private.old_addresses where slug = new.slug;
  -- Only an address that visitors and search engines could have seen
  if tg_op = 'UPDATE' and old.is_published then
    insert into private.old_addresses (slug, practice_id) values (old.slug, old.id);
  end if;
  return new;
end $$;

create table private.old_addresses (
  slug text primary key,
  practice_id uuid not null references public.practices(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index on private.old_addresses (practice_id);
revoke all on private.old_addresses from public, anon, authenticated;
create trigger check_address before insert or update of slug on public.practices for each row execute function private.check_address();
revoke execute on function private.reserved_address(text), private.check_address() from public, anon, authenticated;

-- Where a clinic that used this address before is now
create function public.practice_moved(p_slug text) returns text
language sql stable security definer set search_path = '' as $$
  select s.slug from private.old_addresses o join public.practices s on s.id = o.practice_id and s.is_active
  where o.slug = lower(p_slug) and s.is_published
$$;
revoke execute on function public.practice_moved(text) from public;
grant execute on function public.practice_moved(text) to anon, authenticated;

-- The same function as before, with the longer list and the old addresses
create or replace function public.create_practice(p_code text, p_name text, p_full_name text, p_phone text default null, p_treats_patients boolean default true)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user text := auth.uid(); v_invite uuid; v_practice uuid; v_slug text;
begin
  if v_user is null then raise exception 'Please sign in first.'; end if;
  if nullif(trim(p_name), '') is null or nullif(trim(p_full_name), '') is null then raise exception 'Enter your name and your clinic''s name.'; end if;
  if exists (select 1 from public.members where id = v_user) then raise exception 'You already belong to a clinic.'; end if;
  select i.id into v_invite from public.practice_invites i where i.code = p_code and i.used_at is null and i.expires_at > now() for update;
  if not found then raise exception 'This invite has expired or was already used. Ask Jaagta for a new one.'; end if;

  v_slug := coalesce(nullif(trim(both '-' from left(regexp_replace(lower(trim(p_name)), '[^a-z0-9]+', '-', 'g'), 40)), ''), 'clinic');
  if length(v_slug) < 3 or private.reserved_address(v_slug)
    or exists (select 1 from private.old_addresses where slug = v_slug)
    or exists (select 1 from public.practices where slug = v_slug) then
    v_slug := v_slug || '-' || left(replace(gen_random_uuid()::text, '-', ''), 5);
  end if;
  insert into public.practices (slug, name, phone) values (v_slug, trim(p_name), nullif(trim(p_phone), '')) returning id into v_practice;
  insert into public.members (id, practice_id, full_name, email, phone, role)
  select v_user, v_practice, trim(p_full_name), u.email, nullif(trim(p_phone), ''), 'owner' from auth."user" u where u.id = v_user;
  if p_treats_patients then
    insert into public.professionals (practice_id, member_id, name) values (v_practice, v_user, trim(p_full_name));
  end if;
  update public.practice_invites set used_at = now() where id = v_invite;
  return v_practice;
end $$;
