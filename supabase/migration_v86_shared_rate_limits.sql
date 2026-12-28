-- migration_v86_shared_rate_limits.sql
--
-- Already on the live database, where it was created directly; this file keeps
-- the repository complete. A counter that every web server instance and the
-- mobile app's AI functions share, so a daily limit means one limit.
-- Callers: lib/rate-limit-shared.ts, supabase/functions/_shared/ai-quota.ts.
-- Safe to run again.
create table if not exists public.api_rate_limits (
  key        text primary key check (length(key) between 1 and 256),
  hits       integer not null check (hits >= 1),
  expires_at timestamptz not null
);
create index if not exists api_rate_limits_expiry_idx on public.api_rate_limits (expires_at);
alter table public.api_rate_limits enable row level security;
revoke all on public.api_rate_limits from public, anon, authenticated;
grant all on public.api_rate_limits to service_role;

create or replace function public.consume_rate_limit(p_key text, p_limit integer, p_window_ms bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  checked_at timestamptz := clock_timestamp();
  window_end timestamptz;
  used integer;
begin
  if p_key is null or length(p_key) not between 1 and 256
    or p_limit is null or p_limit not between 1 and 100000
    or p_window_ms is null or p_window_ms not between 1000 and 2678400000 then
    raise exception 'Invalid rate limit parameters';
  end if;

  insert into public.api_rate_limits as limits (key,hits,expires_at)
  values (p_key,1,checked_at + p_window_ms * interval '1 millisecond')
  on conflict (key) do update
  set hits = case when limits.expires_at <= checked_at then 1 else limits.hits + 1 end,
      expires_at = case when limits.expires_at <= checked_at then excluded.expires_at else limits.expires_at end
  where limits.expires_at <= checked_at or limits.hits < p_limit
  returning hits,expires_at into used,window_end;

  if found then
    return jsonb_build_object('allowed',true,'remaining',greatest(0,p_limit-used),'retry_after_ms',0);
  end if;

  select expires_at into window_end from public.api_rate_limits where key=p_key;
  return jsonb_build_object('allowed',false,'remaining',0,
    'retry_after_ms',greatest(1,ceil(extract(epoch from (window_end-checked_at))*1000)::bigint));
end;
$$;
revoke all on function public.consume_rate_limit(text, integer, bigint) from public, anon, authenticated;
grant execute on function public.consume_rate_limit(text, integer, bigint) to service_role;

create or replace function public.cleanup_expired_rate_limits()
returns integer language plpgsql security definer set search_path = '' as $$
declare removed integer;
begin
  with expired as materialized (
    select key from public.api_rate_limits
    where expires_at < now() - interval '1 day'
    order by expires_at limit 5000 for update skip locked
  ), deleted as (
    delete from public.api_rate_limits r using expired e where r.key=e.key returning r.key
  ) select count(*)::integer into removed from deleted;
  return removed;
end;
$$;
revoke all on function public.cleanup_expired_rate_limits() from public, anon, authenticated;
grant execute on function public.cleanup_expired_rate_limits() to service_role;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('cleanup-expired-rate-limits', '30 3 * * *', 'select public.cleanup_expired_rate_limits()');
  end if;
end $$;
