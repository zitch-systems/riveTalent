-- Reproducible fix applied to RiveTalent production via Supabase migration: deny_suspended_admin_database_access.
-- Retains existing grants, role/UID checks, and SECURITY DEFINER search path.
create or replace function public.is_admin(uid uuid) returns boolean language sql stable security definer set search_path to 'pg_catalog' as $function$ select uid is not null and uid = auth.uid() and exists (select 1 from public.profiles p where p.id = uid and p.role = 'admin' and p.suspended is not true); $function$;
