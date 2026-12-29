-- Stands in for what an Amplify backend provides, so the migrations can be
-- tested on a plain Postgres. Never run this on a real backend.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
  if not exists (select 1 from pg_roles where rolname = 'amplify_admin') then create role amplify_admin login bypassrls; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role bypassrls; end if;
end $$;
do $$ begin execute format('grant all on database %I to amplify_admin', current_database()); end $$;
alter schema public owner to amplify_admin;
create schema auth;
create table auth."user" (id text primary key, email text, name text);
create function auth.uid() returns text language sql stable as $$ select nullif(current_setting('request.jwt.claims', true), '')::json->>'sub' $$;
grant usage on schema auth to public;
grant execute on function auth.uid() to public;
grant select, references on auth."user" to amplify_admin;
