-- Where each job hires from, so the site can answer "Can I apply from my
-- country?", plus a monthly snapshot for the public Remote Hiring Index, and a
-- list of company career boards our aggregator jobs link to but we do not read.
--
-- Additive and safe to run before the website code: new nullable columns (no
-- table rewrite), a NOT VALID check (no scan), small partial indexes, and
-- functions only the service role can call. The website fills the columns in
-- bounded batches from /api/cron/hiring (lib/jobs/hiring-check.ts).

-- Production order (the table is large and read all the time):
--   1. The column statement below on its own: a catalog change, no rewrite.
--   2. Each index below as CREATE INDEX CONCURRENTLY, one at a time, outside
--      a transaction; check pg_index.indisvalid afterwards.
--   3. This whole file: the indexes then already exist and are skipped.
-- Run as one transaction without step 2, the index builds would hold the
-- column lock and stop every read of jobs until they finished.

-- Wait at most a few seconds for the table lock instead of queueing every
-- other write behind this update.
set local lock_timeout = '5s';

alter table public.jobs
  add column if not exists hiring_scope text,
  add column if not exists hiring_countries text[],
  add column if not exists hiring_label text,
  add column if not exists hiring_method text,
  add column if not exists hiring_checked_at timestamptz,
  add column if not exists ai_needed boolean,
  add column if not exists ai_checked_at timestamptz,
  add column if not exists ai_relocation boolean,
  add column if not exists ai_visa boolean;

do $$ begin
  alter table public.jobs add constraint jobs_hiring_scope_check
    check (hiring_scope in ('worldwide', 'listed', 'unknown')) not valid;
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.jobs add constraint jobs_hiring_method_check
    check (hiring_method in ('rules', 'ai')) not valid;
exception when duplicate_object then null; end $$;

-- Built concurrently in production before this file runs (see above).
-- "nulls last" matches the order the batch functions read in, so they read
-- only the rows they return.
create index if not exists jobs_hiring_countries_idx on public.jobs using gin (hiring_countries) where is_active;
create index if not exists jobs_hiring_scope_idx on public.jobs (hiring_scope) where is_active;
create index if not exists jobs_hiring_backlog_idx on public.jobs (posted_at desc nulls last) where is_active and hiring_checked_at is null;
create index if not exists jobs_ai_queue_idx on public.jobs (posted_at desc nulls last) where is_active and ai_needed and ai_checked_at is null;

grant select (hiring_scope, hiring_countries, hiring_label) on public.jobs to anon, authenticated;

-- The existing discovery trigger, plus: when the location or text of a job
-- really changes, forget the old answers so the hiring check reads it again;
-- and keep a relocation or visa offer the AI check found in the ad.
create or replace function public.set_job_discovery_metadata()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and (
       new.location is distinct from old.location
    or new.remote is distinct from old.remote
    or new.workplace_hint is distinct from old.workplace_hint
    or new.description is distinct from old.description) then
    new.hiring_scope := null;
    new.hiring_countries := null;
    new.hiring_label := null;
    new.hiring_method := null;
    new.hiring_checked_at := null;
    new.ai_needed := null;
    new.ai_checked_at := null;
    new.ai_relocation := null;
    new.ai_visa := null;
  end if;
  new.workplace_type := public.job_workplace(new.location, new.remote, new.workplace_hint);
  new.relocation_supported := public.job_support(new.description, 'relocation') or coalesce(new.ai_relocation, false);
  new.visa_sponsorship := public.job_support(new.description, 'visa') or coalesce(new.ai_visa, false);
  return new;
end;
$$;

-- Newest unchecked live jobs, with a hint whether the ad talks about visas or
-- relocation in words the strict pattern did not accept.
create or replace function public.jobs_hiring_backlog(p_limit integer)
returns table (id uuid, location text, workplace_type text, mentions_support boolean)
language sql stable security invoker set search_path = '' as $$
  -- Pick the batch first, then read the ad text of those rows only.
  select j.id, j.location, j.workplace_type,
         coalesce(j.description, '') ~* '\m(visas?|work permits?|relocat\w*|sponsorship)\M'
           and not (j.relocation_supported and j.visa_sponsorship)
  from (
    select b.id from public.jobs b
    where b.is_active and b.hiring_checked_at is null
    order by b.posted_at desc nulls last
    limit least(greatest(coalesce(p_limit, 1), 1), 5000)
  ) batch
  join public.jobs j on j.id = batch.id;
$$;

-- Writes the location answers. A row whose location changed since it was
-- read is skipped and read again on the next run.
create or replace function public.apply_job_hiring(p_rows jsonb)
returns integer language plpgsql security invoker set search_path = '' as $$
declare changed integer;
begin
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 1000 then
    raise exception 'expected at most 1000 rows';
  end if;
  update public.jobs j set
    hiring_scope = r.scope,
    hiring_countries = r.countries,
    hiring_label = r.label,
    hiring_method = 'rules',
    hiring_checked_at = now(),
    ai_needed = r.ai_needed
  from jsonb_to_recordset(p_rows) as r(id uuid, location text, scope text, countries text[], label text, ai_needed boolean)
  where j.id = r.id
    and j.location is not distinct from r.location
    and r.scope in ('worldwide', 'listed', 'unknown');
  get diagnostics changed = row_count;
  return changed;
end;
$$;

-- Newest jobs waiting for the AI check, with a fingerprint of the text read.
create or replace function public.jobs_ai_queue(p_limit integer)
returns table (id uuid, title text, location text, workplace_type text, hiring_scope text, description text, desc_md5 text)
language sql stable security invoker set search_path = '' as $$
  select j.id, j.title, j.location, j.workplace_type, j.hiring_scope,
         left(coalesce(j.description, ''), 12000), md5(coalesce(j.description, ''))
  from (
    select q.id, q.posted_at from public.jobs q
    where q.is_active and q.ai_needed and q.ai_checked_at is null
    order by q.posted_at desc nulls last
    limit least(greatest(coalesce(p_limit, 1), 1), 50)
  ) batch
  join public.jobs j on j.id = batch.id
  order by batch.posted_at desc nulls last;
$$;

-- Writes the AI answers. It only fills a place the location left unknown,
-- only ever adds a relocation or visa offer, and skips an ad whose text
-- changed after it was read or that is no longer waiting. An offer counts
-- only if the ad's own text uses the words, so an answer matched to the
-- wrong ad in a batch cannot put a visa badge on a job that never says so.
create or replace function public.apply_job_ai_checks(p_rows jsonb)
returns integer language plpgsql security invoker set search_path = '' as $$
declare changed integer;
begin
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 100 then
    raise exception 'expected at most 100 rows';
  end if;
  update public.jobs j set
    ai_checked_at = now(),
    ai_relocation = coalesce(r.relocation, false) and coalesce(j.description, '') ~* '\m(relocat\w*|moving|move|movers?|housing|accommodation)\M',
    ai_visa = coalesce(r.visa, false) and coalesce(j.description, '') ~* '\m(visas?|sponsor\w*|work permits?|immigration|right to work|work authori[sz]ation)\M',
    relocation_supported = j.relocation_supported
      or (coalesce(r.relocation, false) and coalesce(j.description, '') ~* '\m(relocat\w*|moving|move|movers?|housing|accommodation)\M'),
    visa_sponsorship = j.visa_sponsorship
      or (coalesce(r.visa, false) and coalesce(j.description, '') ~* '\m(visas?|sponsor\w*|work permits?|immigration|right to work|work authori[sz]ation)\M'),
    hiring_scope = case when j.hiring_scope = 'unknown' and r.scope in ('worldwide', 'listed') then r.scope else j.hiring_scope end,
    hiring_countries = case when j.hiring_scope = 'unknown' and r.scope in ('worldwide', 'listed') then r.countries else j.hiring_countries end,
    hiring_label = case when j.hiring_scope = 'unknown' and r.scope in ('worldwide', 'listed') then r.label else j.hiring_label end,
    hiring_method = case when j.hiring_scope = 'unknown' and r.scope in ('worldwide', 'listed') then 'ai' else j.hiring_method end
  from jsonb_to_recordset(p_rows) as r(id uuid, desc_md5 text, scope text, countries text[], label text, relocation boolean, visa boolean)
  where j.id = r.id and md5(coalesce(j.description, '')) = r.desc_md5
    and j.ai_needed and j.ai_checked_at is null;
  get diagnostics changed = row_count;
  return changed;
end;
$$;

-- One row per month; the hiring check refreshes the current month once a day,
-- so the last refresh of a month stays as that month's record.
create table if not exists public.hiring_index_snapshots (
  month date primary key,
  stats jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.hiring_index_snapshots enable row level security;
revoke all on public.hiring_index_snapshots from public, anon, authenticated;
grant select, insert, update on public.hiring_index_snapshots to service_role;

-- Counts for the hiring index. Only totals leave the database.
create or replace function public.hiring_index_stats()
returns jsonb language sql stable security invoker set search_path = '' as $$
  with live as (
    select category, workplace_type, hiring_scope, hiring_countries, hiring_label,
           relocation_supported, visa_sponsorship, posted_at
    from public.jobs
    where is_active and (expires_at is null or expires_at > now()) and flagged is not true
  ),
  africa as (
    select array['DZ','AO','BJ','BW','BF','BI','CV','CM','CF','TD','KM','CG','CD','CI','DJ','EG','GQ','ER','SZ',
      'ET','GA','GM','GH','GN','GW','KE','LS','LR','LY','MG','MW','ML','MR','MU','MA','MZ','NA','NE','NG','RW',
      'ST','SN','SC','SL','SO','ZA','SS','SD','TZ','TG','TN','UG','ZM','ZW','EH','RE','YT','SH']::text[] as codes
  ),
  remote as (
    select l.*,
           l.hiring_scope = 'worldwide' as anywhere,
           l.hiring_scope = 'worldwide' or coalesce(l.hiring_countries && (select codes from africa), false) as to_africa,
           l.hiring_scope = 'worldwide' or coalesce('NG' = any(l.hiring_countries), false) as to_nigeria
    from live l where l.workplace_type = 'remote'
  )
  select jsonb_build_object(
    'generated_at', now(),
    'open_jobs', (select count(*) from live),
    'new_7d', (select count(*) from live where posted_at > now() - interval '7 days'),
    'workplace', (select coalesce(jsonb_object_agg(workplace_type, n), '{}'::jsonb)
                  from (select workplace_type, count(*) n from live group by 1) w),
    'remote', (select jsonb_build_object(
        'total', count(*),
        'checked', count(*) filter (where hiring_scope is not null),
        'worldwide', count(*) filter (where anywhere),
        'open_to_africa', count(*) filter (where to_africa),
        'open_to_nigeria', count(*) filter (where to_nigeria),
        'not_stated', count(*) filter (where hiring_scope = 'unknown'),
        'us_only', count(*) filter (where hiring_countries = array['US']::text[]))
      from remote),
    'remote_where', (select coalesce(jsonb_agg(jsonb_build_object('label', label, 'jobs', n) order by n desc), '[]'::jsonb) from (
        select case when hiring_scope = 'worldwide' then 'Worldwide'
                    when hiring_scope = 'listed' then coalesce(hiring_label, 'Listed countries')
                    else 'Not stated' end as label, count(*) n
        from remote where hiring_scope is not null group by 1 order by 2 desc limit 8) x),
    'fields', (select coalesce(jsonb_agg(jsonb_build_object('category', category, 'jobs', n, 'open_to_africa', a) order by n desc), '[]'::jsonb) from (
        select category, count(*) n, count(*) filter (where to_africa) a
        from remote where hiring_scope is not null and category is not null
        group by 1 having count(*) >= 30 order by 2 desc limit 12) c),
    'relocation', (select jsonb_build_object(
        'relocation', count(*) filter (where relocation_supported),
        'visa', count(*) filter (where visa_sponsorship),
        'either', count(*) filter (where relocation_supported or visa_sponsorship)) from live),
    'move_to', (select coalesce(jsonb_agg(jsonb_build_object('country', c, 'jobs', n) order by n desc), '[]'::jsonb) from (
        select c, count(*) n
        from live, unnest(hiring_countries) c
        where (relocation_supported or visa_sponsorship) and hiring_scope = 'listed' and cardinality(hiring_countries) <= 3
        group by 1 order by 2 desc limit 8) d)
  );
$$;

-- Greenhouse, Lever and Ashby boards that aggregator jobs link to and that the
-- board refresh has never read (no jobs from it, never checked, not backed off).
-- The refresh reads a couple per run; once read, a board is checked or backed
-- off and drops out of this list.
create or replace function public.discovered_ats_boards(p_limit integer)
returns table (source_url text, linked_jobs bigint)
language sql stable security invoker set search_path = '' as $$
  with links as (
    select coalesce(
      'greenhouse|' || lower(substring(j.apply_url from '^https?://(?:job-)?boards\.greenhouse\.io/(?:embed/job_app\?for=)?([A-Za-z0-9_-]{2,80})')),
      'lever|' || lower(substring(j.apply_url from '^https?://jobs\.lever\.co/([A-Za-z0-9_.-]{2,80})')),
      'ashby|' || substring(j.apply_url from '^https?://jobs\.ashbyhq\.com/([A-Za-z0-9_.-]{2,80})(?:[/?#]|$)')
    ) as board
    from public.jobs j
    where j.is_active and j.source <> 'api'
      and j.apply_url ~ '^https?://((job-)?boards\.greenhouse\.io|jobs\.lever\.co|jobs\.ashbyhq\.com)/'
  ),
  boards as (
    select split_part(board, '|', 1) as platform, split_part(board, '|', 2) as slug, count(*) as linked_jobs
    from links
    where board is not null
      and split_part(board, '|', 2) !~* '^(embed|jobs|job_app|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$'
    group by 1, 2
  ),
  urls as (
    select case platform
      when 'greenhouse' then 'https://boards-api.greenhouse.io/v1/boards/' || slug || '/jobs?content=true'
      when 'lever' then 'https://api.lever.co/v0/postings/' || slug || '?mode=json'
      else 'https://api.ashbyhq.com/posting-api/job-board/' || slug || '?includeCompensation=true'
    end as source_url, linked_jobs
    from boards
  )
  select u.source_url, u.linked_jobs
  from urls u
  where not exists (select 1 from public.jobs j where j.source = 'api' and j.source_url = u.source_url)
    and not exists (select 1 from public.ats_board_checks c where c.source_url = u.source_url)
    and not exists (select 1 from public.ats_board_backoff b where b.source_url = u.source_url)
  order by u.linked_jobs desc, u.source_url
  limit least(greatest(coalesce(p_limit, 1), 1), 20);
$$;

revoke all on function public.discovered_ats_boards(integer) from public, anon, authenticated;
grant execute on function public.discovered_ats_boards(integer) to service_role;
revoke all on function public.jobs_hiring_backlog(integer) from public, anon, authenticated;
revoke all on function public.apply_job_hiring(jsonb) from public, anon, authenticated;
revoke all on function public.jobs_ai_queue(integer) from public, anon, authenticated;
revoke all on function public.apply_job_ai_checks(jsonb) from public, anon, authenticated;
revoke all on function public.hiring_index_stats() from public, anon, authenticated;
grant execute on function public.jobs_hiring_backlog(integer) to service_role;
grant execute on function public.apply_job_hiring(jsonb) to service_role;
grant execute on function public.jobs_ai_queue(integer) to service_role;
grant execute on function public.apply_job_ai_checks(jsonb) to service_role;
grant execute on function public.hiring_index_stats() to service_role;
