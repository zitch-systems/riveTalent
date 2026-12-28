# RiveTalent AI

A remote-job site for people in Africa, at https://www.rivetalent.com. It was formerly called RemoteJobs44, and that name is still used in the repository, packages and app identifiers. Support: hello@rivetalent.com.

## What is here

- `app/`, `components/`, `lib/`, `hooks/`: the web app (Next.js 16, React 18, TypeScript, Tailwind)
- `mobile/`: the Expo app, with its own `package.json` (see `mobile/README.md`)
- `supabase/`: database SQL, email templates and edge functions
- `services/`: `jobspy`, a Python job-search service (see `services/jobspy/README.md`)
- `tests/`: database tests (`*.test.mjs`) and Playwright tests (`e2e/`)

## Run it locally

You need Node 24, the version CI uses (`mobile/` CI uses Node 20).

```bash
npm ci
cp .env.example .env.local
```

`.env.example` names the live Supabase project. Change the Supabase values in `.env.local` before you run anything, to your own project or to the read-only test fixture. The fixture needs no database. Start it in one terminal:

```bash
node tests/e2e/fixtures/supabase-readonly.mjs   # http://127.0.0.1:4800
```

Then, in another terminal:

```bash
export NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:4800
export NEXT_PUBLIC_SUPABASE_ANON_KEY=ci-anon-key
export SUPABASE_SERVICE_ROLE_KEY=ci-service-role-key
npm run dev                                     # http://localhost:3000
```

The fixture serves one sample job and refuses writes.

## Database

There is no single command that builds the database, and the SQL files do not apply cleanly to an empty one. For a new project, run them in this order:

1. `supabase/schema.sql`
2. `supabase/fix_rls_recursion.sql` (early migrations need its `is_admin` function)
3. `supabase/migration_v*.sql` in number order (there are two v66 files), with `supabase/payment_fulfillment.sql` just before v80
4. `supabase/subscription_expiry.sql`, then `supabase/profile_insert_guard.sql`
5. `supabase/migrations/*.sql` in file name order

In a local rehearsal, v19, v29, v57 and v64 failed with errors, and v47 and v54 could not run without `pg_cron` and `pg_net`. The admin overview lists any database function the site needs that is not installed.

Not part of that order: `setup.sql` (an older all-in-one setup), `catchup_v9_to_v16.sql` (for old databases) and `create_admin.sql`. Some migrations are not applied on the live database: `docs/RELEASE_2026-12-28.md` lists which ones still have to be, and which must not.

## Edge functions

The functions are in `supabase/functions/`. Deploy one with `supabase functions deploy <name>`, and set secrets with `supabase secrets set`. They read:

- AI functions: `AI_API_KEY`, `AI_API_URL`, `AI_MODEL`
- `send-job-alerts`: `PUSH_CRON_SECRET`
- Paystack functions: `PAYSTACK_SECRET_KEY`
- Provided by Supabase: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`

## Checks before a pull request

```bash
npm run type-check
npm run lint
npm run test:unit
node --test tests/*.test.mjs
```

End-to-end tests run against a build. With the fixture running and the three variables above exported:

```bash
npx playwright install --with-deps chromium
npm run build
npm run start &
BASE_URL=http://localhost:3000 npx playwright test --project=chromium
```

The tests use http://localhost:3000 unless you set `BASE_URL`. CI runs a chosen set of spec files; see `.github/workflows/ci.yml`.

## Release

Vercel builds `main`. `vercel.json` also sets the scheduled jobs and runs functions in `dub1` (Dublin), to keep them near the database. If the database moves region, change `regions` to match. For the private admin entrance, see `docs/AUTH_AND_ADMIN.md`.

## Monitoring

`/api/health` answers 200 when the site can read its database and 503 when it cannot. Point an uptime monitor at it. Set `ERROR_REPORT_URL` to a Slack or Discord webhook to hear about server errors. The admin overview shows when job imports last ran.

## Documents in `docs/`

Audits and reports describe the code on the day they were written.

- Setup and operations: `AUTH_AND_ADMIN.md`, `jobspy.md`, `ROLLBACK_PLAN.md`
- Brand and design: `RIVETALENT_DESIGN_SYSTEM.md`, `RIVETALENT_TRANSITION.md`, `RIVETALENT_DESIGN_AUDIT.md`, `ORIGINAL_DESIGN_BRIEF.md`
- Full audits: `AUDIT_2026-07-06.md`, `AUDIT_2026_07.md`, `AUDIT_2026_07_round2.md`, `AUDIT_2026-07-08_supabase_webvitals.md`, `AUDIT_2026-10-09_end_to_end.md`, `AUDIT_2026-10-10_mobile_and_web.md`, `AUDIT_2026-12-11_end_to_end.md`, `AUDIT_INVENTORY.md`
- Security: `AUTH_AUDIT.md`, `RLS_AUDIT.md`, `SECURITY_REPORT.md`, `SECURITY_RISK_REPORT.md`, `SECURITY_SEO_AUDIT_2026.md`, `CLOUDFLARE_DNS_WAF_AUDIT_2026.md`
- Other reviews and change reports: `ACCESSIBILITY_AUDIT.md`, `ADMIN_AUDIT.md`, `ARCHITECTURE_AUDIT.md`, `FUNCTIONALITY-AUDIT.md`, `INDEX_AUDIT.md`, `PERFORMANCE_REPORT.md`, `SEO_REPORT.md`, `TECHNICAL_DEBT.md`, `FIX_REPORT_hardening_phase1.md`, `FIX_SUMMARY.md`, `MIGRATION_REPORT.md`
