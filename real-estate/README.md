# Jaagta Real Estate

Software for real estate agents: buyers, homes, matching, deals, tasks and imports.
It started as a copy of Realestate_CRM (September 2026) with the auto-dialler removed.

## Run the web app

1. Put `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `apps/web/.env.local`.
2. `pnpm install`
3. `pnpm --filter "@realestate-crm/web" dev`

## Know before you build

- `supabase/migrations/` does not contain the main tables (leads, people, projects and so on). They are needed before setting up a new database.
- The phone app in `apps/mobile` has not been built or tested since the copy.
- The dialler tables are still in the migrations and the generated types.
