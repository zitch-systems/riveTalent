-- The hiring check also reads a place named in a job's title when the location
-- names none: "Marketing Manager (remote US)" with the location "Anywhere"
-- (lib/jobs/hiring-countries.ts, placeInTitle). The batch function now returns
-- the title as well.
--
-- Postgres cannot change the columns a function returns in place, so it is
-- dropped and created again; the migration runs as one transaction, so callers
-- wait a moment rather than miss it. The website reads the title when it is
-- there and works as before without it, so this can run before or after the
-- website code.
drop function if exists public.jobs_hiring_backlog(integer);

-- Newest unchecked live jobs, with a hint whether the ad talks about visas or
-- relocation in words the strict pattern did not accept.
create function public.jobs_hiring_backlog(p_limit integer)
returns table (id uuid, location text, workplace_type text, mentions_support boolean, title text)
language sql stable security invoker set search_path = '' as $$
  -- Pick the batch first, then read the ad text of those rows only.
  select j.id, j.location, j.workplace_type,
         coalesce(j.description, '') ~* '\m(visas?|work permits?|relocat\w*|sponsorship)\M'
           and not (j.relocation_supported and j.visa_sponsorship),
         j.title
  from (
    select b.id from public.jobs b
    where b.is_active and b.hiring_checked_at is null
    order by b.posted_at desc nulls last
    limit least(greatest(coalesce(p_limit, 1), 1), 5000)
  ) batch
  join public.jobs j on j.id = batch.id;
$$;

revoke all on function public.jobs_hiring_backlog(integer) from public, anon, authenticated;
grant execute on function public.jobs_hiring_backlog(integer) to service_role;
