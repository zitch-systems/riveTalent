-- migration_v81_job_apply_channel_cancelled_day_pass.sql
--
-- Not needed on the live database: since December 2026 a Day Pass can no
-- longer be cancelled. Harmless if it is run.
--
-- B1 (audit 2026-12-11), mobile half. /api/profile/cancel-subscription sets
-- subscriptions.status = 'cancelled' for every billing type, and the billing
-- page promises "you keep access until then". The web Day Pass gate already
-- accepts 'active' or 'cancelled'; the direct mobile RPC from v75 still required
-- 'active', so a cancelled-but-unexpired Day Pass lost the apply link in the app.
--
-- Identical to v75 except the status filter. The period window
-- (current_period_start <= now() < current_period_end), plan_expires_at, the
-- 10-apply cap, suspension, and the security definer / search_path / grants are
-- unchanged. Idempotent.
create or replace function public.job_apply_channel(p_job_id uuid)
returns table (apply_url text, apply_email text)
language sql
stable
security definer
set search_path = ''
as $$
  select j.apply_url, j.apply_email
  from public.jobs j
  where j.id = p_job_id
    and j.is_active = true
    and coalesce(j.flagged, false) = false
    and (j.expires_at is null or j.expires_at > now())
    and exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and coalesce(p.suspended, false) = false
        and (
          p.role = 'admin'
          or (
            p.plan = 'pro'
            and (p.plan_expires_at is null or p.plan_expires_at > now())
          )
          or (
            p.plan = 'daily'
            and p.plan_expires_at > now()
            and exists (
              select 1
              from public.subscriptions s
              where s.user_id = p.id
                and s.billing = 'daily'
                -- A cancelled Day Pass is a one-time charge the user already
                -- paid for: it keeps access until current_period_end (B1).
                and s.status in ('active', 'cancelled')
                and s.current_period_start <= now()
                and s.current_period_end > now()
                and (
                  exists (
                    -- Historical access to a channel already consumed by this
                    -- user remains available, including their tenth apply.
                    select 1 from public.applications a
                    where a.user_id = p.id and a.job_id = p_job_id
                  )
                  or (
                    select count(*)
                    from public.applications a
                    where a.user_id = p.id
                      and a.applied_at >= s.current_period_start
                  ) < 10
                )
              )
          )
        )
    );
$$;

revoke all on function public.job_apply_channel(uuid) from public, anon;
grant execute on function public.job_apply_channel(uuid) to authenticated;
