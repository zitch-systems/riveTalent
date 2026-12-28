-- migration_v87_company_aggregates.sql
--
-- Already on the live database, where both were created directly; this file
-- keeps the repository complete, so a new database has the company directory.
-- Callers: app/companies, app/api/companies, app/api/admin/companies.
-- Safe to run again. Run it before migration_v29.sql on a new database, which
-- sets the permissions of the first one.
CREATE OR REPLACE FUNCTION public.companies_aggregate()
 RETURNS TABLE(name text, logo text, job_count bigint, categories text[], featured boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select
    trim(j.company)                         as name,
    coalesce(
      max(j.logo) filter (where j.logo is not null and j.logo <> ''),
      upper(substring(trim(j.company) from 1 for 1))
    )                                       as logo,
    count(*)                                as job_count,
    array_agg(distinct j.category) filter (where j.category is not null) as categories,
    bool_or(j.featured)                     as featured
  from public.jobs j
  where j.is_active = true
    and (j.flagged = false or j.flagged is null)
    and (j.expires_at is null or j.expires_at > now())
    and j.company is not null
    and trim(j.company) <> ''
  group by trim(j.company)
  order by count(*) desc;
$function$;

CREATE OR REPLACE FUNCTION public.admin_companies_aggregate()
 RETURNS TABLE(company text, source text, source_url text, apply_url_sample text, active_count bigint, inactive_count bigint, last_updated timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select
    (array_agg(j.company    order by j.updated_at desc nulls last))[1] as company,
    (array_agg(j.source     order by j.updated_at desc nulls last))[1] as source,
    (array_agg(j.source_url order by j.updated_at desc nulls last))[1] as source_url,
    (array_agg(j.apply_url
       order by (j.apply_url is null), j.updated_at desc nulls last))[1] as apply_url_sample,
    count(*) filter (where j.is_active = true)                                  as active_count,
    count(*) filter (where j.is_active = false or j.is_active is null)          as inactive_count,
    max(j.updated_at)                                                            as last_updated
  from public.jobs j
  where j.company is not null and trim(j.company) <> ''
  group by lower(trim(j.company));
$function$;

revoke all on function public.companies_aggregate() from public, anon, authenticated;
grant execute on function public.companies_aggregate() to service_role;
revoke all on function public.admin_companies_aggregate() from public, anon, authenticated;
grant execute on function public.admin_companies_aggregate() to service_role;
