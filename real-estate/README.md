# Jaagta Real Estate

Software for real estate agents: buyers, homes, matching, deals, tasks and imports.
It started as a copy of Realestate_CRM (September 2026) with the auto-dialler removed.

## Run the web app

1. Put `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY` in `apps/web/.env.local`. They come from the app's AWS Amplify backend. Amplify sets them itself when it deploys.
2. `pnpm install`
3. `pnpm --filter "@realestate-crm/web" dev`

## Know before you build

- **Backend:** AWS Amplify Gen 3 (Postgres and sign-in), set up in `apps/web/amplify.jsonc`.
- **Database:** `apps/web/migrations/` builds everything from empty. Add a new file for each change; never edit one that has been deployed.
- **One database, many agencies:** every table has a `tenant_id`, and row level security keeps each agency to its own rows. A new table needs both, plus a check in `apps/web/database-tests/access.sql`.
- **From stage to sale:** a buyer's stage drives the sale. Triggers in `20261229200000_pipeline.sql` open the deal, reserve the home at Booking and mark it sold at Won, so change the stage and never write those by hand.
- **Few connections:** the free database refuses requests when too many arrive together, so `lib/backend/limit.ts` sends at most four at a time per server.
- **Site visits:** a visit is always with the agent who has the buyer. Triggers in `20261229210000_site_visits.sql` refuse overlapping visits, move the buyer to Site visit and keep the reminder in step.
- **Test the database:** `sh database-tests/run.sh` in `apps/web`, with `PGHOST`, `PGPORT` and `PGUSER` pointing at a throwaway Postgres 16. It recreates a database called `jaagta_test`.
- **Database types:** run the tests, then `pnpm --filter "@realestate-crm/database" types`.
- **Agency websites:** `app/[agency]` shows one at `/its-address`. It has a page for each home (`homes/[id]`) and project (`projects/[project]`), a search, a list of saved homes that stays on the visitor's device, and a form for owners. Visitors can only call `agency_site()`, `send_enquiry()`, `request_visit()` and `send_owner_enquiry()`; none gives out unit numbers or buyers. A new page at the top level needs its name added to the reserved addresses in the migrations.
- **New projects:** `projects.on_website` shows a project on the agency's website even without a home listed in it, with the sizes and prices from its configurations. The front page then opens with a street drawn from the number of towers and floors (`components/site/skyline.tsx`). Sold out projects drop off. Its pictures are in `project_photos`, handled like the photos of homes; one of the kind `concept` is computer-made and always carries a label that says so.
- **An agency's look:** its logo, the picture at the top, Instagram and colours are in `agency_sites`. A colour theme only changes the brand variables, under `[data-theme]` in `globals.css`.
- **Photos of homes:** the browser makes them smaller, `inventory/[id]/photo-actions.ts` puts them in a private S3 bucket, and `/photos/<id>.jpg` shows them. Amplify's S3 integration sets `BUCKET_NAME` and `BUCKET_REGION`. For a local S3 stand-in, also set `BUCKET_ENDPOINT`. When a photo, home or agency is deleted, a trigger puts the ids in `private.photo_trash`, and `lib/photos/trash.ts` deletes the files the next time a manager removes or changes a picture. Files of a deleted agency go with anyone's next clean-up.
- **Owners:** requests from "Sell or let your home" are in `owner_enquiries`, apart from buyers, and appear under Owners.
- **Alerts for enquiries:** web push, free and without another account. A trigger queues an alert for each enquiry a visitor sends, and `lib/alerts/send.ts` sends them. Run `node scripts/alert-keys.mjs` in `apps/web` once for each deployment, set the two `ALERT_` variables and run the `select` it prints with admin access. Without them, alerts stay hidden. Never put the private key in the repo.
- **Forgotten passwords:** Amplify's own sign-in emails send the link, which opens `/login/reset`. They come from a shared address, at most 100 a day for the AWS account. Set up our own mail server (`platform.customEmail.smtp`) before that is too few.
- **Agencies join by invite:** someone listed in `platform_admins` makes a link under Agencies, which opens `/start/<code>` and works once, for 7 days. Add the first person there with admin access to the database: `insert into platform_admins (user_id) values ('<their id in auth.user>')`. The sign-in service still lets anyone make a login, but without an invite a login can see and do nothing.
- The phone app in `apps/mobile` still expects Supabase. It does not work with this backend, and has not been built or tested since the copy.
