-- ============================================================
-- RemoteJobs44 — Migration v85
-- Company-free free-text search for callers who can't see the employer.
--
-- NOT FOR THE LIVE DATABASE. It rewrites every job while the table is locked,
-- and a broad search would then read about nine times as much. The live
-- database has lighter, title-only versions of the public functions below, and
-- the website keeps hidden employers out of search itself
-- (lib/jobs/text-search.ts). Fine for a new, empty database.
--
-- WHY (audit 2026-12-11, W2):
--   jobs.search_vector (migration_v17) indexes `company` at weight B, and
--   search_jobs_trgm (migration_v18) also matches `q <% company`. The
--   /api/jobs response masks the employer as "Hidden Company" for anon /
--   free / Day Pass callers, but `GET /api/jobs?q=<employer>` still
--   returned exactly that employer's jobs — unmasking them one query at a
--   time. Employer mentions inside title / description / requirements /
--   benefits leak the same way (the response scrubs them with
--   scrubCompanyIdentity, the index did not).
--
-- WHAT:
--   1. jobs.search_vector_public: the v17 vector minus `company`, with the
--      employer name scrubbed out of title / description / requirements /
--      benefits (same rule as lib/jobs/company-mask.ts scrubCompanyMentions:
--      names < 3 chars untouched, word-bounded, case-insensitive, trailing
--      legal suffix also tried without). Maintained by the existing
--      jobs_search_vector_update() trigger alongside search_vector.
--   2. GIN index on it.
--   3. search_jobs_public / search_jobs_public_count: identical to
--      search_jobs / search_jobs_count but over search_vector_public.
--      search_jobs_trgm_public / search_jobs_trgm_public_count: identical
--      to the v18 trigram pair but title-only (uses jobs_title_trgm_idx),
--      rechecked against the scrubbed title, never `company`.
--   4. Same security posture as the originals after v65: security invoker,
--      EXECUTE for service_role only (the route calls them through the
--      service-role client). app/api/jobs/route.ts routes every caller
--      without canSeeCompanyName (anything but pro/admin) to these.
--
-- COST — run off-peak:
--   * The backfill UPDATE rewrites every jobs row once (~100-200k rows):
--     expect tens of seconds to a few minutes and one table's worth of dead
--     tuples (v78's aggressive autovacuum settings reclaim them; a manual
--     `VACUUM (ANALYZE) public.jobs;` afterwards is recommended).
--   * The GIN index build holds a SHARE lock on jobs (blocks ingest writes,
--     not reads) for its duration. To avoid that, create it beforehand with
--       create index concurrently if not exists jobs_search_vector_public_idx
--         on public.jobs using gin (search_vector_public);
--     outside a transaction — the `if not exists` below then no-ops. (Build
--     it AFTER the backfill for a faster build.)
--   * Storage: a second tsvector per row + its GIN index, roughly the size
--     of search_vector + jobs_search_vector_idx.
--   * Per-write trigger cost grows by one more to_tsvector pass plus a few
--     regexp_replace calls over the job text.
-- Idempotent — safe to re-run.
-- ============================================================

begin;

-- 1) Column ------------------------------------------------------------
alter table public.jobs
  add column if not exists search_vector_public tsvector;

-- 2) Helpers -----------------------------------------------------------
-- Removes the employer name from free text. Pure function of its inputs.
create or replace function public.jobs_scrub_company(p_text text, p_company text)
returns text
language plpgsql
immutable
parallel safe
set search_path = pg_catalog
as $$
declare
  v_name text := btrim(coalesce(p_company, ''));
  v_out  text := p_text;
  v      text;
begin
  if p_text is null or p_text = '' or length(v_name) < 3 then
    return p_text;
  end if;
  foreach v in array array[
    v_name,
    btrim(regexp_replace(v_name, '[,.]?\s+(inc|llc|ltd|limited|gmbh|corp|corporation|co)\.?$', '', 'i'))
  ] loop
    continue when length(v) < 3;
    v_out := regexp_replace(
      v_out,
      case when v ~ '^\w' then '\m' else '' end
        || regexp_replace(v, '([.*+?^${}()|\[\]\\])', '\\\1', 'g')
        || case when v ~ '\w$' then '\M' else '' end,
      ' ',
      'gi'
    );
  end loop;
  return v_out;
end;
$$;

-- The v17 weighting without `company`, over scrubbed text.
-- STABLE (not IMMUTABLE) because array_to_string is STABLE.
create or replace function public.jobs_public_search_vector(
  p_title        text,
  p_company      text,
  p_skills       text[],
  p_location     text,
  p_type         text,
  p_level        text,
  p_description  text,
  p_requirements text[],
  p_benefits     text[]
)
returns tsvector
language sql
stable
parallel safe
set search_path = pg_catalog
as $$
  select
      setweight(to_tsvector('english', coalesce(public.jobs_scrub_company(p_title, p_company), '')), 'A')
    || setweight(to_tsvector('english', coalesce(array_to_string(p_skills, ' '), '')), 'B')
    || setweight(to_tsvector('english', coalesce(p_location, '')), 'C')
    || setweight(to_tsvector('english', coalesce(p_type, '')), 'C')
    || setweight(to_tsvector('english', coalesce(p_level, '')), 'C')
    || setweight(to_tsvector('english', coalesce(public.jobs_scrub_company(p_description, p_company), '')), 'D')
    || setweight(to_tsvector('english', coalesce(public.jobs_scrub_company(array_to_string(p_requirements, ' '), p_company), '')), 'D')
    || setweight(to_tsvector('english', coalesce(public.jobs_scrub_company(array_to_string(p_benefits, ' '), p_company), '')), 'D');
$$;

-- These run inside the jobs trigger as the WRITING role (service_role for
-- ingest, authenticated admins via the "Admins can manage jobs" policy), so
-- both need EXECUTE. They read no tables; anon has no business calling them.
revoke all on function public.jobs_scrub_company(text, text) from public, anon;
grant execute on function public.jobs_scrub_company(text, text) to authenticated, service_role;
revoke all on function public.jobs_public_search_vector(text, text, text[], text, text, text, text, text[], text[]) from public, anon;
grant execute on function public.jobs_public_search_vector(text, text, text[], text, text, text, text, text[], text[]) to authenticated, service_role;

-- 3) Trigger: search_vector exactly as v17, plus search_vector_public ----
create or replace function public.jobs_search_vector_update()
returns trigger
language plpgsql
set search_path = public, pg_catalog
as $$
begin
  new.search_vector :=
      setweight(to_tsvector('english', coalesce(new.title, '')),                                          'A')
    || setweight(to_tsvector('english', coalesce(new.company, '')),                                        'B')
    || setweight(to_tsvector('english', coalesce(array_to_string(new.skills,        ' '), '')),            'B')
    || setweight(to_tsvector('english', coalesce(new.location, '')),                                       'C')
    || setweight(to_tsvector('english', coalesce(new.type, '')),                                           'C')
    || setweight(to_tsvector('english', coalesce(new.level, '')),                                          'C')
    || setweight(to_tsvector('english', coalesce(new.description, '')),                                    'D')
    || setweight(to_tsvector('english', coalesce(array_to_string(new.requirements,  ' '), '')),            'D')
    || setweight(to_tsvector('english', coalesce(array_to_string(new.benefits,      ' '), '')),            'D');
  new.search_vector_public := public.jobs_public_search_vector(
    new.title, new.company, new.skills, new.location, new.type, new.level,
    new.description, new.requirements, new.benefits
  );
  return new;
end;
$$;

revoke execute on function public.jobs_search_vector_update() from public, anon, authenticated;
grant execute on function public.jobs_search_vector_update() to service_role;

-- The existing trigger (v17) already fires on every source column,
-- including company, so it needs no change.

-- 4) Backfill (see COST above). Only touches rows not yet filled, so a
--    re-run after an interrupted apply resumes where it stopped.
update public.jobs j
   set search_vector_public = public.jobs_public_search_vector(
         j.title, j.company, j.skills, j.location, j.type, j.level,
         j.description, j.requirements, j.benefits)
 where j.search_vector_public is null;

create index if not exists jobs_search_vector_public_idx
  on public.jobs using gin (search_vector_public);

-- 5) RPCs ----------------------------------------------------------------
create or replace function public.search_jobs_public(
  q             text,
  v_category    text    default null,
  v_type        text    default null,
  v_level       text    default null,
  v_remote_only boolean default false,
  v_location    text    default null,
  v_timezone    text    default null,
  v_salary_min  numeric default null,
  v_salary_max  numeric default null,
  v_posted_days int     default null,
  v_offset      int     default 0,
  v_limit       int     default 12
)
returns setof public.jobs
language sql
stable
security invoker
set search_path = public
as $$
  select j.*
  from public.jobs j
  where j.search_vector_public @@ websearch_to_tsquery('english', substring(q from 1 for 200))
    and j.is_active = true
    and (j.flagged = false or j.flagged is null)
    and (j.expires_at is null or j.expires_at > now())
    and (v_category    is null or j.category = v_category)
    and (v_type        is null or j.type     = v_type)
    and (v_level       is null or j.level    = v_level)
    and (not v_remote_only or j.remote = true
         or j.location ~* '(remote|worldwide|anywhere|global|distributed|wfh)')
    and (v_location    is null or j.location ilike '%' || v_location || '%')
    and (v_timezone    is null or j.timezone ilike '%' || v_timezone || '%')
    and (v_salary_min  is null or j.salary_max >= v_salary_min)
    and (v_salary_max  is null or j.salary_min <= v_salary_max)
    and (v_posted_days is null or j.posted_at >= now() - (v_posted_days || ' days')::interval)
  order by
    ts_rank(j.search_vector_public, websearch_to_tsquery('english', substring(q from 1 for 200))) desc,
    j.featured desc nulls last,
    j.posted_at desc
  offset v_offset
  limit  v_limit;
$$;

create or replace function public.search_jobs_public_count(
  q             text,
  v_category    text    default null,
  v_type        text    default null,
  v_level       text    default null,
  v_remote_only boolean default false,
  v_location    text    default null,
  v_timezone    text    default null,
  v_salary_min  numeric default null,
  v_salary_max  numeric default null,
  v_posted_days int     default null
)
returns bigint
language sql
stable
security invoker
set search_path = public
as $$
  select count(*)::bigint
  from public.jobs j
  where j.search_vector_public @@ websearch_to_tsquery('english', substring(q from 1 for 200))
    and j.is_active = true
    and (j.flagged = false or j.flagged is null)
    and (j.expires_at is null or j.expires_at > now())
    and (v_category    is null or j.category = v_category)
    and (v_type        is null or j.type     = v_type)
    and (v_level       is null or j.level    = v_level)
    and (not v_remote_only or j.remote = true
         or j.location ~* '(remote|worldwide|anywhere|global|distributed|wfh)')
    and (v_location    is null or j.location ilike '%' || v_location || '%')
    and (v_timezone    is null or j.timezone ilike '%' || v_timezone || '%')
    and (v_salary_min  is null or j.salary_max >= v_salary_min)
    and (v_salary_max  is null or j.salary_min <= v_salary_max)
    and (v_posted_days is null or j.posted_at >= now() - (v_posted_days || ' days')::interval);
$$;

-- Trigram fallback: title only. `q <% j.title` drives jobs_title_trgm_idx;
-- the scrubbed-title recheck runs only on those candidates so a title like
-- "Acme — Backend Engineer" can't be found by typing "acme".
create or replace function public.search_jobs_trgm_public(
  q             text,
  v_category    text    default null,
  v_type        text    default null,
  v_level       text    default null,
  v_remote_only boolean default false,
  v_location    text    default null,
  v_timezone    text    default null,
  v_salary_min  numeric default null,
  v_salary_max  numeric default null,
  v_posted_days int     default null,
  v_offset      int     default 0,
  v_limit       int     default 12
)
returns setof public.jobs
language sql
stable
security invoker
set search_path = public
as $$
  select j.*
  from public.jobs j
  where length(coalesce(substring(q from 1 for 80), '')) >= 3
    and substring(q from 1 for 80) <% j.title
    and substring(q from 1 for 80) <% public.jobs_scrub_company(j.title, j.company)
    and j.is_active = true
    and (j.flagged = false or j.flagged is null)
    and (j.expires_at is null or j.expires_at > now())
    and (v_category    is null or j.category = v_category)
    and (v_type        is null or j.type     = v_type)
    and (v_level       is null or j.level    = v_level)
    and (not v_remote_only or j.remote = true
         or j.location ~* '(remote|worldwide|anywhere|global|distributed|wfh)')
    and (v_location    is null or j.location ilike '%' || v_location || '%')
    and (v_timezone    is null or j.timezone ilike '%' || v_timezone || '%')
    and (v_salary_min  is null or j.salary_max >= v_salary_min)
    and (v_salary_max  is null or j.salary_min <= v_salary_max)
    and (v_posted_days is null or j.posted_at >= now() - (v_posted_days || ' days')::interval)
  order by word_similarity(substring(q from 1 for 80), public.jobs_scrub_company(j.title, j.company)) desc,
           j.featured desc nulls last,
           j.posted_at desc
  offset v_offset
  limit  v_limit;
$$;

create or replace function public.search_jobs_trgm_public_count(
  q             text,
  v_category    text    default null,
  v_type        text    default null,
  v_level       text    default null,
  v_remote_only boolean default false,
  v_location    text    default null,
  v_timezone    text    default null,
  v_salary_min  numeric default null,
  v_salary_max  numeric default null,
  v_posted_days int     default null
)
returns bigint
language sql
stable
security invoker
set search_path = public
as $$
  select count(*)::bigint
  from public.jobs j
  where length(coalesce(substring(q from 1 for 80), '')) >= 3
    and substring(q from 1 for 80) <% j.title
    and substring(q from 1 for 80) <% public.jobs_scrub_company(j.title, j.company)
    and j.is_active = true
    and (j.flagged = false or j.flagged is null)
    and (j.expires_at is null or j.expires_at > now())
    and (v_category    is null or j.category = v_category)
    and (v_type        is null or j.type     = v_type)
    and (v_level       is null or j.level    = v_level)
    and (not v_remote_only or j.remote = true
         or j.location ~* '(remote|worldwide|anywhere|global|distributed|wfh)')
    and (v_location    is null or j.location ilike '%' || v_location || '%')
    and (v_timezone    is null or j.timezone ilike '%' || v_timezone || '%')
    and (v_salary_min  is null or j.salary_max >= v_salary_min)
    and (v_salary_max  is null or j.salary_min <= v_salary_max)
    and (v_posted_days is null or j.posted_at >= now() - (v_posted_days || ' days')::interval);
$$;

-- 6) Grants: mirror v65 for the original search RPCs ---------------------
revoke all on function public.search_jobs_public(text, text, text, text, boolean, text, text, numeric, numeric, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.search_jobs_public(text, text, text, text, boolean, text, text, numeric, numeric, integer, integer, integer) to service_role;
revoke all on function public.search_jobs_public_count(text, text, text, text, boolean, text, text, numeric, numeric, integer) from public, anon, authenticated;
grant execute on function public.search_jobs_public_count(text, text, text, text, boolean, text, text, numeric, numeric, integer) to service_role;
revoke all on function public.search_jobs_trgm_public(text, text, text, text, boolean, text, text, numeric, numeric, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.search_jobs_trgm_public(text, text, text, text, boolean, text, text, numeric, numeric, integer, integer, integer) to service_role;
revoke all on function public.search_jobs_trgm_public_count(text, text, text, text, boolean, text, text, numeric, numeric, integer) from public, anon, authenticated;
grant execute on function public.search_jobs_trgm_public_count(text, text, text, text, boolean, text, text, numeric, numeric, integer) to service_role;

notify pgrst, 'reload schema';

commit;
