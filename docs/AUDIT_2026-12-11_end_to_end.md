# RemoteJobs44 — Critical End-to-End Audit (2026-12-11)

Scope: the live production deployment (Vercel), the web app (Next.js routes, middleware,
auth, payments, paywall), the Expo app (`mobile/`), the Supabase edge functions, and the
dependency tree. Baseline: `main` @ `de15719`, which is also what production runs
(deployment `dpl_5p1YUW4hhyJjmqo8gPxPGX9cm8QY`, so no code drift between repo and live).

This follows [`AUDIT_2026-10-10_mobile_and_web.md`](./AUDIT_2026-10-10_mobile_and_web.md).
Items it already lists (D1–D25) are not repeated unless their status changed.

## How it was done

| Area | What was run |
|---|---|
| Live production (read-only) | Vercel deployments, runtime errors (7 d) and logs, project settings; `GET /api/jobs` and `/jobs` on `remotejobs44.com` through the Vercel connector |
| Web | `tsc`, `eslint`, full `vitest` suite, `node --test tests/*.test.mjs` (PGlite DB tests), `npm audit --omit=dev`, production build against the CI fixture, and the exact CI Playwright command against that build |
| Code review | Three independent reviews (web API security; payments and entitlements; mobile + edge functions), each claim traced through the code; the highest-impact claims re-checked by hand before being listed here |
| Mobile | `tsc`, full `jest` suite |

**Not available this time:** the Supabase connector no longer has permission on the
production project (`gnyilmahiyddplsrrhoq`), and this environment's network policy blocks the
project host. No database-side check (RLS, advisors, `pg_cron`, D2/D3/D4 status) was possible.

## Result at a glance

| # | Sev | Area | Finding | Status |
|---|---|---|---|---|
| **P1** | **Critical** | Production | **The site is down for its core function: every Supabase call from production fails** | Owner action |
| **S1** | **Critical** | Web deps | `next@16.4.0` in production has two unauthenticated RCE advisories (image optimizer, which the site uses) | **Fixed** |
| M1 | High | Mobile | Edit profile could rename the user to the demo name "Ada Obi" | **Fixed** |
| M2 | Medium-High | Mobile | Saving after a slow/failed load erased bio, links and experience | **Fixed** (edit and preferences screens) |
| B1 | Medium | Payments | Cancelling a Day Pass blocked every apply ("still syncing" 503) despite the UI promising access until the end | **Fixed** (web, and mobile via v81) |
| W1 | Medium | Paywall | `/api/recommendations` leaked employer URLs / hiring emails (the paid apply channel) to free users | **Fixed** |
| B2 | Medium | Payments | Refunds and chargebacks never revoke access | **Fixed** (needs v80) |
| R1 | Medium | Referrals | Agents can claim commission on existing customers | **Fixed** |
| R2 | Medium | Referrals | Commission is lost whenever the mobile verify or reconcile credits first | **Fixed** (needs v80) |

Every other finding (B3, B4, M3–M8, W2–W4, S2) is also fixed; see "Fixed in the follow-up commit". Only **P1** and **O1** remain, and both are owner actions. **The fixes need migrations and edge-function deploys before or with the code: see "Deploy steps".**

## Baseline and verification

| Check | Before | After first commit | After all fixes |
|---|---|---|---|
| Web `tsc --noEmit` | clean | clean | clean |
| Web `eslint .` | 0 errors, 47 warnings | 0 errors, 47 warnings | 0 errors, 47 warnings |
| Web `vitest run` | 79 files, 925 tests | 80 files, 929 tests | 90 files, 1000 tests |
| Web `node --test tests/*.test.mjs` (PGlite) | 52 pass | 52 pass | 88 pass |
| `npm audit --omit=dev` | 9 (2 critical, 7 high) | 1 high (`zod` 3.x) | **0** |
| Web build (CI fixture) | — | succeeds | succeeds |
| Web e2e, exact CI command (chromium) | — | 84 / 84 | 84 / 84 |
| Mobile `tsc --noEmit` | clean | clean | clean |
| Mobile `jest` | 25 suites, 175 tests | 26 suites, 179 tests | 29 suites, 206 tests |

## P1 — Critical — Production cannot reach its database (owner action)

At 16:18 UTC on 2026-12-11:

* `GET https://remotejobs44.com/api/jobs?limit=1` → **HTTP 500** `{"error":"Failed to load jobs"}`.
* `https://remotejobs44.com/jobs` renders **"0 live roles — Couldn't load jobs"**.
* Vercel runtime errors from production, all `TypeError: fetch failed` (a transport failure, not
  an HTTP error from Supabase): `job-detail fetch failed` on `/jobs/[id]`, `[fetchJobs] no-q SELECT
  failed` on `/jobs`, and `ats_refresh.lock_failed` on the 16:15 cron run.
* The Supabase connector, which had read access to this project for the 2026-10-10 audit, now
  answers "You do not have permission to perform this action" for it, and the project is not in its
  project list. That is consistent with the project being paused, restricted, transferred or
  removed, but it can't be confirmed from here.

Vercel keeps only about an hour of runtime logs on this plan, so the start time is unknown. The
first failing cron run in the retained window is 16:15 UTC.

**What to do now:** open the Supabase dashboard for `gnyilmahiyddplsrrhoq`. Check project status
(paused / restricted for billing or egress / restoring) and the organization's billing. The
connector's lost access suggests a change at the organization or project level. Once it is back,
re-grant the connector so the database half of this audit (D2/D3/D4 and advisors) can be re-run.

Related gap: nothing alerted on this. Every page degraded to an empty state with HTTP 200 (only
`/api/jobs` returns 500). Add an uptime check that asserts a non-zero job count, e.g. on
`/api/jobs?limit=1`.

## Fixed in this PR

### S1 — Critical — Next.js 16.4.0 → 16.4.6

Production ran `next@16.4.0`. It is affected by, among others:

* [GHSA-2464-fhr4-w9xw](https://github.com/advisories/GHSA-2464-fhr4-w9xw): unauthenticated RCE in
  the Image Optimization API when SVG files are used.
* [GHSA-673q-mjm6-r5xr](https://github.com/advisories/GHSA-673q-mjm6-r5xr): unauthenticated RCE in
  `use cache` functions returning typed arrays.
* [GHSA-7qx7-33qx-rqx2](https://github.com/advisories/GHSA-7qx7-33qx-rqx2): SVG rejection bypass in
  image optimization.

The site uses `next/image` with remote patterns, including `cdn.filestackcontent.com`, which serves
user-uploaded content. The image-optimizer advisories therefore apply.

The fix is a patch bump of `next` and `eslint-config-next` to `16.4.6`, plus `npm audit fix`
(non-breaking). That fix moved `@vercel/functions` 3.7.1 → 3.13.0 and patched `ws` (DoS) and
`cross-spawn`. Verified with the build and full test matrix above.

### M1 — High — Edit profile overwrote the user's name with "Ada Obi" (mobile)

`useProfile()` starts with the demo profile and fills in the real one asynchronously.
`profile/edit.tsx` seeded its name field once (`useState(profile.name)`) and never updated it.
Opening Edit profile and tapping Save, e.g. after adding a bio, wrote the demo name over the user's
real name. `name` is the one column the app may write directly, so the write succeeded.

**Fix:**

* The name field is now seeded from the real profile when it arrives, unless the user has already
  typed.
* `useProfile()` exposes `found`, so the screen can tell the real row from the demo seed.

### M2 — Medium-High — Save could erase bio, links and experience (mobile)

`fetchDetails()` turned a failed read into empty values, and the screen had no loading gate. Saving
after a slow or failed load PATCHed `bio:''`, `links:{}` and `experience:[]` over the stored values.
This became reachable with #251, which made these writes succeed.

**Fix:**

* A throwing `fetchDetailsOrThrow()`. The best-effort `fetchDetails()` is kept for display-only
  callers.
* A pure `canSaveProfileEdit()` gate (`mobile/src/lib/profile-edit.ts`). Save is disabled until
  both the profile and its details have actually loaded.
* 4 tests. The gate's wiring inside the screen is covered by the type check, not a render test:
  the mobile project tests pure logic only.

**Still open:** `profile/preferences.tsx` has the same pattern for `skills` / `target_role`, because
`fetchPreferences()` also swallows errors. Apply the same gate there.

### B1 — Medium — Cancelling a Day Pass blocked all further applies (web)

`/api/profile/cancel-subscription` sets `status='cancelled'` for any billing type. The billing page
promises "you keep access until then". But the Day Pass gate in `/api/applications` only looked for
`status='active'`. After a cancel it found no row and answered every apply with 503 "Your day pass
is still syncing". All plans are one-time charges, so for a Day Pass the cancel stopped nothing and
only removed what the user had paid for.

**Fix:** the gate accepts `active` or `cancelled`. The existing `current_period_end` check still
rejects an expired pass. A new test fails on the old code (503) and passes on the fix (201).

**Still open:** the mobile apply-channel RPC `job_apply_channel` (`migration_v75.sql:33-34`) also
requires `status='active'`, so on the app a cancelled Day Pass still loses the apply link. That
needs a migration, and the database couldn't be reached here. Alternatively, don't offer "Cancel"
on one-time plans at all.

### W1 — Medium — `/api/recommendations` leaked the paid apply channel to free users (web)

For callers who may not see the company, `/api/jobs` scrubs descriptions with
`scrubCompanyIdentity`, which removes URLs, `mailto:` links, emails and career domains.
`/api/recommendations` used `scrubCompanyMentions`, which only removes the company name. A free user
calling `GET /api/recommendations` could read "Apply at https://boards.greenhouse.io/acme/…" or
"jobs@acme.com" from the description. That gave them the employer identity and the apply channel
that Pro sells.

**Fix:** the transform moved to `lib/jobs/recommendation-transform.ts` and now uses
`scrubCompanyIdentity`. 3 tests; the leak test fails on the old scrubber.

## Fixed in the follow-up commit

Each fix has a test that fails on the old code. The original description of every finding is
kept under "Original finding text" below.

| # | Fix |
|---|---|
| B2 | Webhook handles `refund.processed` and resolved, merchant-accepted disputes (`lib/paystack/reversal.ts`, new `reverse_paystack_charge` in v80). It revokes only the still-unused part of that charge's own paid window (pro-rata for partial refunds). Later stacked purchases slide back, so refunding an old used-up charge revokes nothing. Idempotent per refund/dispute via `paystack_reversals`; marks the pending commission `reversed`; ops get an email for every reversal and for disputes it can't act on. Admins are never touched |
| R1 | Attribution only applies to accounts created in the last 24 h with no paid ledger row (`REFERRAL_ATTRIBUTION_WINDOW_HOURS`), on both `/auth/callback` and `/api/referral/attribute` |
| R2 | `fulfill_paystack_charge` (v80) records the commission inside the same transaction on every call, guarded so a commission failure can't undo the credit. That covers webhook, web verify, mobile verify and reconcile |
| B3 | A lower-tier charge during active Pro is stored as `needs_review` instead of raising. Webhook and reconcile return normally; ops get one deduplicated email. Web verify shows a "payment under review" notice instead of a success page; the mobile edge verify returns 409 `{review:true}` |
| B4 | `restore-subscription` uses `admin_restore_entitlement` (v80): one locked transaction, `greatest(now, current) + period`, and a Day Pass on top of Pro adds 24 h of Pro. Recorded in the admin audit log, not the payment ledger |
| M2 | The preferences screen gets the same load-gating as the edit screen (`canSavePreferences`) |
| B1 (mobile) | v81 makes the `job_apply_channel` RPC accept a cancelled-but-unexpired Day Pass |
| M3 | Turning off job alerts deletes the push token server-side. The "Application updates" toggle, which nothing read, is removed |
| M4 | `send-job-alerts` pages tokens 1000 at a time, chunks `.in()` to 200 ids, and aborts on query errors instead of sending generic alerts |
| M5 | v82 `claim_push_token` reassigns a shared device's token to the signed-in user; sign-out deletes the token with a retry |
| M6 | v83 sets a 2 MB `file_size_limit` and image-only `allowed_mime_types` on the `avatars` bucket. The upload path type-checks and returns safe errors |
| M7 | `delete-account` edge function: pinned `supabase-js`, admin self-delete blocked, Paystack subscription disabled first, every delete error-checked, generic errors. The `profiles` row cascades from `auth.users` |
| M8 | Referral code is read-only in the app; the invite screen hides the code until a real one exists. Saved-jobs `hydrate()` keeps saves made during hydration |
| W2 | v85 adds `search_vector_public` (no `company`) and `search_jobs_public*` RPCs. `/api/jobs` uses them for callers without `seeCompany` |
| W3 | Self-delete, admin single delete and bulk delete try Paystack `/subscription/disable` first (`lib/paystack/disable-subscription.ts`). Failures are logged and reported to the admin but never block deletion |
| W4 | `suspended` is checked on `/api/profile` PATCH, `/api/cv` POST, both AI routes and the three AI edge functions. The AI routes validate the body before spending quota |
| S2 | `zod` 3 → 4.6.7 (`z.guid()` keeps v3's UUID leniency; `z.record` takes a key schema). `npm audit --omit=dev` is now clean |

## Deploy steps (owner)

> **Out of date.** Follow `docs/RELEASE_2026-12-28.md` instead. In particular, do not run v85 on
> the live database: it locks the jobs table and makes broad searches much heavier.

Order matters: v80 changes the return shape and adds functions the new code calls.

1. Restore P1 first; none of this can be applied while the project is unreachable.
2. Apply, in order, `supabase/migration_v80_payment_reversals.sql`, `migration_v81_…`,
   `migration_v82_…`, `migration_v83_…` (check the bucket settings in the dashboard first),
   and `migration_v85_search_without_company.sql`. v85 backfills a column and builds a GIN
   index on `jobs`: run it off-peak. Do **not** re-run `payment_fulfillment.sql` afterwards;
   it would put back the old `fulfill_paystack_charge`.
3. `supabase functions deploy delete-account send-job-alerts ai-cv-review ai-cover-letter ai-interview-prep paystack-verify`
4. Deploy the web app (merge), then ship a mobile build for the app-side changes.

## Still open

| # | Sev | Finding |
|---|---|---|
| P1 | Critical | Production database unreachable (owner action, above) |
| O1 | Low | Runtime-log retention is about 1 hour, too short to investigate incidents like P1. Add a log drain or longer retention (Vercel setting) |

Known limits of this round:

* Edge functions were type-reviewed and unit-tested by source inspection, not run under Deno.
* No screen-render tests exist for mobile; screen wiring is covered by `tsc` and pure-logic tests.
* The mobile app's handling of the new 409 `{review:true}` from `paystack-verify` wasn't checked on a device.
* Chargebacks reverse the full remaining amount: the unit of Paystack's dispute `refund_amount` isn't reliably documented.
* The AI routes still count a request against quota when the AI provider itself returns 5xx.
* Dev-only: `vitest`'s bundled `vite` has a high advisory (dev server only, not shipped); `npm audit fix` crashed on an npm internal error. Bump `vitest` separately.

### Original finding text

| # | Sev | Area | Finding and recommendation |
|---|---|---|---|
| B2 | Medium | Payments | `app/api/paystack/webhook/route.ts:314`: `refund.processed` and `charge.dispute.*` fall into `default: break`. A refunded or charged-back annual buyer keeps Pro for the year, and the ledger still says paid. Handle both: revoke or shorten `plan_expires_at` and record the reversal |
| R1 | Medium | Referrals | `attributeReferral` (`lib/referral/attribution.ts:39`) only checks `referred_by IS NULL`, never that the account is new. `/auth/callback` attributes on every OAuth, magic-link and recovery login while the 30-day `rj44_ref` cookie exists. `/api/referral/attribute` accepts any `{code}` from any signed-in user. An agent can post their link to existing paying members and earn commission on renewals they didn't drive. Only attribute accounts younger than N hours with no prior paid subscription |
| R2 | Medium | Referrals | Commission is only recorded when the webhook or web verify call is the one that credits (`credited:true`). The mobile edge `paystack-verify` and `lib/paystack/reconcile.ts` never record it. On mobile the edge verify normally wins the race, so the commission is lost every time. The comment in `lib/referral/commission.ts` saying "the second caller is a harmless no-op" is wrong. Record commission idempotently from every crediting path, keyed on the reference |
| B3 | Low-Medium | Payments | A lower-tier charge that lands while Pro is active raises in `fulfill_paystack_charge` (`payment_fulfillment.sql:46-49`). The webhook keeps returning 503 until Paystack gives up, and reconcile only logs a warning. The customer has paid and gets nothing, with no ops alert (unlike `notifyOrphanCharge`). Alert on it and refund, or credit it as extra days |
| M3 | Medium | Mobile | Turning off "New job matches" only flips a local flag. The stored push token isn't deleted, and `send-job-alerts` sends to every token. "Application updates" has no server-side reader at all. Delete or flag the token server-side |
| M4 | Medium | Edge fn | `send-job-alerts` reads all tokens without paging, so the PostgREST default cap of 1000 silently drops users. It sends all user ids in a single `.in()` call and ignores its error: on failure every user is treated as having no preferences and gets the generic alert. Page and chunk both |
| M5 | Medium | Mobile | Push tokens are upserted `onConflict:'token'`, but RLS only lets users update their own row. On a shared device the second account's upsert fails silently, so alerts for account A keep arriving after B signs in. Clear the token on sign-out server-side, or reassign it through a definer function |
| M6 | Low-Medium | Mobile / Storage | Avatars still upload straight to the public `avatars` bucket with the user's token. `migration_v45` sets no `file_size_limit` or `allowed_mime_types`; size and extension checks are client-side only. Set both on the bucket (check the dashboard first; it may already be set) |
| M7 | Low-Medium | Edge fn | `delete-account`: deletes rows with errors ignored before `deleteUser`, which can leave an auth user with no profile row. It returns raw `error.message`, has no admin self-delete block, and doesn't mark the subscription cancelled, unlike the web route |
| W2 | Low | Paywall | Free-text search indexes `company`, so `GET /api/jobs?q=<employer>` returns exactly that employer's "Hidden Company" jobs and unmasks them one query at a time. Exclude `company` from the vector used for callers without `seeCompany` |
| W3 | Low | Payments | Account deletion (web route and both admin delete paths) marks the subscription cancelled locally but never calls Paystack `/subscription/disable`. Checkout now creates one-time charges only, so this matters only for legacy recurring subscriptions. Confirm in the Paystack dashboard that none remain active |
| W4 | Low | Web | `suspended` isn't checked on `/api/profile` PATCH, `/api/cv` POST, the two AI routes or the three AI edge functions. The AI routes also spend the daily quota before validating the body, so a free user's single review can be used up by a 400 |
| B4 | Low | Admin | `restore-subscription` sets `plan_expires_at = now + period` rather than `greatest(now, current) + period`, so restoring a Day Pass for someone with months of Annual left cuts them to 24 h. It also has no transaction or ledger row |
| M8 | Low | Mobile | The fallback referral code is written straight to `profiles.referral_code`, a column the app can't update, and the error isn't checked. The user then shares a code that doesn't exist. Saved-jobs `hydrate()` can also drop saves made during hydration |
| S2 | Low | Web deps | `zod` 3.25.76 is in the range of [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) (memory exhaustion on oversized constrained collections). The fix is zod 4, a breaking migration. Request bodies are size-bounded before parsing on the routes reviewed, so exposure is low; plan the upgrade |
| O1 | Low | Ops | Runtime-log retention is about 1 hour, too short to investigate incidents like P1. Add a log drain or longer retention |

## Status of earlier findings

* **D2, D3, D4, D14 (database):** not re-checked; the database was unreachable.
* **D6–D8, D22, D23 (store release):** no change in the repo since 2026-10-10.
* **D12 `delete-account` edge deploy:** the source is fixed (2026-10-10). Whether
  `supabase functions deploy delete-account` was run couldn't be checked.
* **D19:** CI still runs 8 of the e2e spec files; the other seven are still left out.

## Verified sound (this pass)

* **Payments core:** one atomic, per-user-locked `fulfill_paystack_charge` RPC behind the webhook,
  web verify, edge verify and reconcile. Amount, currency and plan are re-checked in SQL. The
  webhook HMAC-SHA512 is computed over the raw body with a constant-time compare and fails closed.
  Replays and races are idempotent. Entitlement is read from `plan_expires_at` at request time
  (no reliance on the cron), and the plan columns are protected by grants plus the v62 trigger.
* **Web authz:** every `/api/admin/*` route except `2fa/*` uses `requireAdmin` (role, suspended
  kill-switch, 2FA). Cron routes use a constant-time secret that fails closed. Bearer auth for the
  app validates with `getUser(token)` and never falls back to cookies.
* **Input handling:** `.or()` filters built from user input are sanitised. `/api/profile` uses a
  field whitelist and pins `avatar_url` to the caller's folder. SSRF guards on `ats`/`rss`
  re-validate every redirect. The Resend webhook verifies Svix signatures.
* **Mobile:** no service-role key or secret in the bundle. A crafted Paystack return link grants
  nothing. Sessions are encrypted at rest with the key in SecureStore. The F5–F8 and #251 fixes are
  in place.

## Suggested order

1. **P1** — restore the Supabase project today; add an uptime check on job count.
2. Apply the migrations and deploy the edge functions ("Deploy steps"), then merge this PR.
3. Ship a mobile build with the app-side fixes.
4. Re-grant the Supabase connector and re-run the database checks (D2/D3/D4).
5. **O1** — add a log drain.
