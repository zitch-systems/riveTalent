-- migration_v90_job_type_index.sql
--
-- Safe to run again. Run it at a quiet moment: imports wait while it builds.
--
-- Fewer than one job in 20 is not full-time. Without an index, the filters for
-- internships, freelance, part-time and contract work read thousands of jobs to
-- fill one page, and page 4 of the internships came close to the statement
-- timeout. Only those jobs are in this index, so it stays small.
create index if not exists jobs_type_visible_idx
  on public.jobs (type, featured desc, posted_at desc)
  where is_active = true and (flagged = false or flagged is null) and type <> 'full-time';
