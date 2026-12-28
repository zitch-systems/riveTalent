-- migration_v88_photo_replace_refunded_commission.sql
--
-- Run after migration_v80 and migration_v83. Safe to run again.
--
-- 1. Profile photos from the app. The app uploads with "replace if it exists",
--    and Storage then looks for the old photo first. The avatars bucket
--    (migration_v45) lets people add, change and delete their own photo but
--    not look it up, so every upload from the app was refused.
drop policy if exists "avatar select own folder" on storage.objects;
create policy "avatar select own folder" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- 2. Agent totals without refunded payments. migration_v80 marks the
--    commission of a refunded payment 'reversed'. The totals from
--    migration_v36 still counted it as earned. Only the last condition of each
--    function is new; "create or replace" keeps their permissions.
create or replace function public.agent_commission_summary(p_agent_id uuid)
returns table (
  charges bigint,
  subscribers bigint,
  total_commission numeric,
  paid_commission numeric,
  pending_commission numeric
)
language sql stable security invoker set search_path = public, pg_temp
as $$
  select
    count(*)::bigint,
    count(distinct referred_user_id)::bigint,
    coalesce(sum(commission_amount), 0)::numeric,
    coalesce(sum(commission_amount) filter (where status = 'paid'), 0)::numeric,
    coalesce(sum(commission_amount) filter (where status <> 'paid'), 0)::numeric
  from public.agent_commissions
  where agent_id = p_agent_id
    and status <> 'reversed';
$$;

create or replace function public.agent_commission_plan_breakdown(p_agent_id uuid)
returns table (plan text, count bigint, gross numeric, commission numeric)
language sql stable security invoker set search_path = public, pg_temp
as $$
  select plan,
         count(*)::bigint,
         coalesce(sum(amount), 0)::numeric,
         coalesce(sum(commission_amount), 0)::numeric
  from public.agent_commissions
  where agent_id = p_agent_id
    and status <> 'reversed'
  group by plan;
$$;

create or replace function public.agent_commission_admin_summary()
returns table (
  agent_id uuid,
  charges bigint,
  subscribers bigint,
  total_commission numeric,
  unpaid_commission numeric
)
language sql stable security invoker set search_path = public, pg_temp
as $$
  select agent_id,
         count(*)::bigint,
         count(distinct referred_user_id)::bigint,
         coalesce(sum(commission_amount), 0)::numeric,
         coalesce(sum(commission_amount) filter (where status <> 'paid'), 0)::numeric
  from public.agent_commissions
  where agent_id is not null
    and status <> 'reversed'
  group by agent_id;
$$;
