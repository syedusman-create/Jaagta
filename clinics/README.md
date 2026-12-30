# Jaagta Clinics

Software for physiotherapists, dentists and others whose patients come back, at a clinic or at the patient's home. A patient books a first visit on the clinic's page, the professional sends a treatment plan, and the patient accepts it once, which books every visit.

Tests and sample screens use made-up patient names only.

## Run it

1. Put `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY` in `.env.local`. They come from the app's AWS Amplify backend. Amplify sets them itself when it deploys.
2. `pnpm install`
3. `pnpm dev`

## Know before you build

- **Pages:** `/<clinic>` is a clinic's own website (problems treated, people, booking), `/visits/<link>` is a patient's own page, and `/dashboard` is for the clinic. A new page at the top level needs its name added to the reserved addresses in the migrations.
- **Backend:** AWS Amplify Gen 3 (Postgres and sign-in), set up in `amplify.jsonc`. It needs its own database, apart from real estate.
- **Database:** `migrations/` builds everything from empty. Add a new file for each change; never edit one that has been deployed.
- **One database, many clinics:** every table has a `practice_id`, and row level security keeps each clinic to its own rows. A new table needs both, plus a check in `database-tests/access.sql`.
- **Visits and plans change only through functions**, never directly. They hold the professional's diary while they check it, so two people can't take the same time.
- **Who sees what:** owners see everything in their clinic, professionals see their own patients, and reception sees every visit but no visit notes, health background or exercises. Patients see the advice, never the notes.
- **A patient's link is their key.** Keep it out of logs and other sites. A booking from the website always makes a new patient with a new link, even for a known phone number, because the person has not proved who they are. The team joins the two records.
- **Home visit codes:** the team can't read a visit's code from the database, so select `VISIT` from `lib/types.ts`, never `*`. The code is a courtesy check, not proof: anyone holding the patient's link, including the clinic that sent it, can see it there.
- **Times:** servers run in UTC. Show and read times through `lib/time.ts`, which uses India's.
- **Few connections:** the free database refuses requests when too many arrive together, so `lib/backend/limit.ts` sends at most four at a time per server.
- **Medical rules:** no patient reviews, ratings, before and after pictures or "best" claims on a clinic's page. Have a lawyer check the wording and the handling of patient data before the first real clinic uses it.
- **Test the database:** `sh database-tests/run.sh`, with `PGHOST`, `PGPORT` and `PGUSER` pointing at a throwaway Postgres 16. It recreates a database called `jaagta_clinics_test`.
- **Clinics join by invite:** someone listed in `platform_admins` makes a link under Clinics, which opens `/start/<code>` and works once, for 7 days. Add the first person there with admin access to the database.
- **Pictures** are kept in the database as small files, at most 300 KB each and 12 for a clinic, plus a portrait for each person. Lists select every column except `data`.
- **Starter texts** (`lib/starters.ts`) are general drafts. They stay hidden until the clinic has read them and switched them on.
- **Alerts for the team:** free web push. A trigger queues an alert for each thing a patient does, and `lib/alerts/send.ts` sends them. Run `node scripts/alert-keys.mjs` once for each deployment, set the two `ALERT_` variables and run the `select` it prints with admin access. Without them, alerts stay hidden. Never put the private key in the repo.
- **Patients get no automatic messages.** The clinic sends links, reminders and changes on WhatsApp with the buttons in the app.
