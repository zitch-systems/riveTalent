-- migration_v89_archive_stale_jobs.sql
--
-- Already live on RiveTalent; this file gives a new database the same function.
-- Safe to run again.
--
-- migration_v47 closed jobs by posting date, so a job an employer still lists
-- went away once it was old. This version goes by the last time a source listed
-- the job, and takes the 100 oldest per call: one update over the whole backlog
-- runs into the statement timeout. /api/cron/daily calls it until nothing is
-- left or its time is up.

create or replace function public.archive_stale_jobs(max_age_days integer default 60)
returns integer
language plpgsql
security definer
set search_path to ''
as $function$
declare
  affected integer;
begin
  if max_age_days is null or max_age_days < 1 then
    raise exception 'max_age_days must be a positive integer';
  end if;

  with candidates as materialized (
    select j.id
    from public.jobs j
    where j.is_active = true
      and j.last_seen_at < now() - make_interval(days => max_age_days)
    order by j.last_seen_at, j.id
    limit 100
    for update skip locked
  ), changed as (
    update public.jobs j
    set is_active = false, archived_at = now()
    from candidates c
    where j.id = c.id
      and j.is_active = true
      and j.last_seen_at < now() - make_interval(days => max_age_days)
    returning j.id
  )
  select count(*)::integer into affected from changed;
  return affected;
end;
$function$;

revoke all on function public.archive_stale_jobs(integer) from public, anon, authenticated;
grant execute on function public.archive_stale_jobs(integer) to service_role;

select cron.schedule('archive-stale-jobs', '0 3 * * *', $$select public.archive_stale_jobs(60)$$);
