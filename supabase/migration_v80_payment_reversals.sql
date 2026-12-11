-- ============================================================
-- RemoteJobs44 — Migration v80: payment reversals, review queue,
-- idempotent referral commission, atomic admin restore.
-- Run AFTER migration_v79 (and after supabase/payment_fulfillment.sql, whose
-- fulfill_paystack_charge this file supersedes with `create or replace`).
--
-- Audit 2026-12-11 findings:
--   B2  refund.processed / resolved chargebacks never revoked access.
--       -> paystack_transactions gains a status + the credited window, and
--          reverse_paystack_charge() revokes the unconsumed part of THAT
--          charge's window, idempotently per reversal key.
--   B3  a Day Pass charge landing while Pro is active raised forever.
--       -> fulfil now records it in the ledger as status 'needs_review' and
--          returns {credited:false, review:true}; retries are no-ops.
--   R2  commission was only written by whichever TS caller credited first.
--       -> record_referral_commission(reference) derives the row from the
--          ledger; fulfil calls it (guarded) on EVERY successful call, so the
--          webhook, web verify, mobile edge verify and reconcile all record it.
--          The existing partial unique index agent_commissions_reference_key
--          (v33) makes it idempotent.
--   B4  admin restore shortened longer entitlements and was not atomic.
--       -> admin_restore_entitlement() extends from greatest(now, expiry).
--
-- Revocation rule (B2) — documented here because it is a business rule:
--   Each paid charge records the window it bought: [period_start, period_end)
--   where period_start = greatest(now, expiry at purchase time). A reversal
--   removes only the part of THAT window that is still in the future
--   (period_end - greatest(now, period_start)), scaled by the reversed share of
--   the not-yet-reversed amount for partial refunds. The profile expiry is
--   pulled back by that much (later charges' windows slide back with it, so
--   their length is preserved), never below now; reaching now downgrades to
--   free. Consequences: refunding an old charge whose window was already used
--   up revokes nothing, and refunding it never eats a newer separately-paid
--   period. Legacy ledger rows without a window fall back to
--   [created_at, created_at + period). Admin profiles are never touched.
--   Commission for a fully reversed charge is marked 'reversed' unless it was
--   already paid out (reported back so ops can claw it back).
--
-- Idempotent — safe to re-run.
-- ============================================================

-- ── 1. Ledger: status + credited window ─────────────────────
alter table public.paystack_transactions
  add column if not exists status text not null default 'paid',
  add column if not exists period_start timestamptz,
  add column if not exists period_end timestamptz,
  add column if not exists reversed_amount integer not null default 0,
  add column if not exists reversed_at timestamptz,
  add column if not exists review_notified_at timestamptz;

alter table public.paystack_transactions
  drop constraint if exists paystack_transactions_status_check;
alter table public.paystack_transactions
  add constraint paystack_transactions_status_check
  check (status in ('paid', 'needs_review', 'partially_reversed', 'refunded', 'charged_back'));

create index if not exists paystack_transactions_needs_review_idx
  on public.paystack_transactions (created_at) where status = 'needs_review';

-- ── 2. Reversal log (one row per Paystack refund / chargeback) ──
create table if not exists public.paystack_reversals (
  reversal_key        text primary key,
  reference           text not null references public.paystack_transactions(reference),
  kind                text not null check (kind in ('refund', 'chargeback')),
  user_id             uuid references public.profiles(id) on delete set null,
  amount              integer not null default 0,
  revoked_seconds     bigint not null default 0,
  previous_expires_at timestamptz,
  new_expires_at      timestamptz,
  downgraded          boolean not null default false,
  created_at          timestamptz not null default now()
);
create index if not exists paystack_reversals_reference_idx on public.paystack_reversals (reference);
create index if not exists paystack_reversals_user_idx on public.paystack_reversals (user_id);
alter table public.paystack_reversals enable row level security;
revoke all on table public.paystack_reversals from anon, authenticated;
grant all on table public.paystack_reversals to service_role;

-- ── 3. Referral commission, derived from the ledger ─────────
create or replace function public.record_referral_commission(p_reference text)
returns jsonb
language plpgsql security invoker
set search_path = ''
as $$
declare
  v_charge public.paystack_transactions%rowtype;
  v_agent_id uuid;
  v_agent public.profiles%rowtype;
  v_rate numeric;
  v_gross numeric;
begin
  select * into v_charge from public.paystack_transactions where reference = p_reference;
  if not found then return jsonb_build_object('recorded', false, 'reason', 'charge_not_found'); end if;
  if v_charge.status not in ('paid', 'partially_reversed') then
    return jsonb_build_object('recorded', false, 'reason', 'charge_not_payable');
  end if;
  select referred_by into v_agent_id from public.profiles where id = v_charge.user_id;
  if v_agent_id is null then return jsonb_build_object('recorded', false, 'reason', 'not_referred'); end if;
  select * into v_agent from public.profiles where id = v_agent_id;
  if not found or v_agent.role is distinct from 'agent' then
    return jsonb_build_object('recorded', false, 'reason', 'referrer_not_agent');
  end if;
  v_rate := coalesce(v_agent.commission_rate, 0);
  v_gross := coalesce(v_charge.amount, 0)::numeric / 100;
  -- A 0% row is still recorded: the agent's conversion stats need it.
  insert into public.agent_commissions(agent_id, agent_email, agent_name, referred_user_id,
    plan, billing, amount, currency, commission_rate, commission_amount, paystack_reference, status)
  values (v_agent_id, v_agent.email, v_agent.name, v_charge.user_id, v_charge.plan,
    case v_charge.selection when 'daily' then 'daily' when 'pro_annual' then 'annually' else 'monthly' end,
    v_gross, coalesce(v_charge.currency, 'NGN'), v_rate, round(v_gross * v_rate / 100, 2),
    p_reference, 'pending')
  on conflict (paystack_reference) where paystack_reference is not null do nothing;
  if not found then return jsonb_build_object('recorded', false, 'reason', 'already_recorded'); end if;
  return jsonb_build_object('recorded', true, 'agent_id', v_agent_id,
    'commission', round(v_gross * v_rate / 100, 2));
end;
$$;
revoke all on function public.record_referral_commission(text) from public, anon, authenticated;
grant execute on function public.record_referral_commission(text) to service_role;

-- Commission bookkeeping must never roll back a payment credit.
create or replace function public.try_record_referral_commission(p_reference text)
returns void
language plpgsql security invoker
set search_path = ''
as $$
begin
  perform public.record_referral_commission(p_reference);
exception when others then
  raise warning 'referral commission not recorded for %: %', p_reference, sqlerrm;
end;
$$;
revoke all on function public.try_record_referral_commission(text) from public, anon, authenticated;
grant execute on function public.try_record_referral_commission(text) to service_role;

-- ── 4. Fulfilment (supersedes payment_fulfillment.sql) ──────
create or replace function public.fulfill_paystack_charge(
  p_reference text, p_user_id uuid, p_selection text,
  p_amount integer, p_currency text,
  p_customer_code text default null, p_subscription_code text default null,
  p_email_token text default null
) returns jsonb
language plpgsql security invoker
set search_path = ''
set timezone = 'UTC'
as $$
declare
  v_profile public.profiles%rowtype;
  v_charge public.paystack_transactions%rowtype;
  v_subscription public.subscriptions%rowtype;
  v_tier text;
  v_billing text;
  v_expected integer;
  v_start timestamptz;
  v_expiry timestamptz;
begin
  if p_reference is null or p_reference !~ '^[A-Za-z0-9_-]{1,200}$' or p_user_id is null then
    raise exception 'Invalid payment reference or account';
  end if;
  v_expected := case p_selection when 'daily' then 50000 when 'pro' then 299900 when 'pro_annual' then 2999900 end;
  if v_expected is null or p_amount is null or p_currency is distinct from 'NGN'
    or abs(p_amount::bigint - v_expected) > 100 then
    raise exception 'Invalid payment plan, amount or currency';
  end if;
  v_tier := case when p_selection = 'daily' then 'daily' else 'pro' end;
  v_billing := case p_selection when 'daily' then 'daily' when 'pro_annual' then 'annually' else 'monthly' end;

  -- Serialize all purchases for this user, including DIFFERENT references.
  select * into v_profile from public.profiles where id = p_user_id for update;
  if not found then raise exception 'Payment account not found'; end if;
  select * into v_charge from public.paystack_transactions where reference = p_reference;
  if found then
    if v_charge.user_id is distinct from p_user_id then raise exception 'Payment account mismatch'; end if;
    -- Whichever caller lands second still backfills a missing commission.
    perform public.try_record_referral_commission(p_reference);
    return jsonb_build_object('credited', false, 'plan', v_charge.plan,
      'expires_at', v_profile.plan_expires_at, 'status', v_charge.status);
  end if;
  select * into v_subscription from public.subscriptions where paystack_reference = p_reference;
  if found and v_subscription.user_id is distinct from p_user_id then raise exception 'Payment account mismatch'; end if;

  -- A lower-tier delayed payment must not erase an active higher entitlement.
  -- Record it for ops review (refund or manual credit) instead of raising:
  -- raising made the webhook 503 until Paystack gave up, with no alert.
  if v_subscription.id is null and v_profile.role <> 'admin'
    and v_profile.plan = 'pro' and v_profile.plan_expires_at > now() and v_tier = 'daily' then
    insert into public.paystack_transactions(reference, user_id, plan, selection, amount, currency, status)
      values(p_reference, p_user_id, v_tier, p_selection, p_amount, p_currency, 'needs_review');
    return jsonb_build_object('credited', false, 'review', true, 'status', 'needs_review',
      'reason', 'lower_tier_while_pro', 'plan', v_profile.plan, 'expires_at', v_profile.plan_expires_at);
  end if;

  -- Backfill the immutable ledger for an already-credited legacy subscription.
  if v_subscription.id is not null then
    insert into public.paystack_transactions(reference, user_id, plan, selection, amount, currency, status)
      values(p_reference, p_user_id, v_tier, p_selection, p_amount, p_currency, 'paid');
    perform public.try_record_referral_commission(p_reference);
    return jsonb_build_object('credited', false, 'plan', v_subscription.plan,
      'expires_at', v_subscription.current_period_end, 'status', 'paid');
  end if;

  v_start := greatest(now(), coalesce(v_profile.plan_expires_at, now()));
  v_expiry := v_start
    + case p_selection when 'daily' then interval '24 hours' when 'pro_annual' then interval '1 year' else interval '1 month' end;
  insert into public.paystack_transactions(reference, user_id, plan, selection, amount, currency,
    status, period_start, period_end)
    values(p_reference, p_user_id, v_tier, p_selection, p_amount, p_currency, 'paid', v_start, v_expiry);
  if v_profile.role <> 'admin' then
    update public.profiles set plan = v_tier, plan_expires_at = v_expiry, updated_at = now() where id = p_user_id;
  end if;
  insert into public.subscriptions(user_id, plan, billing, status, paystack_reference,
    paystack_customer_code, paystack_subscription_code, paystack_email_token,
    current_period_start, current_period_end, currency, price)
  values(p_user_id, v_tier, v_billing, 'active', p_reference, p_customer_code,
    p_subscription_code, p_email_token, now(), v_expiry, p_currency, p_amount::numeric / 100)
  on conflict (user_id) do update set
    plan = excluded.plan, billing = excluded.billing, status = excluded.status,
    paystack_reference = excluded.paystack_reference,
    paystack_customer_code = excluded.paystack_customer_code,
    paystack_subscription_code = excluded.paystack_subscription_code,
    paystack_email_token = excluded.paystack_email_token,
    current_period_start = excluded.current_period_start,
    current_period_end = excluded.current_period_end,
    currency = excluded.currency, price = excluded.price, updated_at = now();
  perform public.try_record_referral_commission(p_reference);
  return jsonb_build_object('credited', true, 'plan', v_tier, 'expires_at', v_expiry, 'status', 'paid');
end;
$$;
revoke all on function public.fulfill_paystack_charge(text,uuid,text,integer,text,text,text,text) from public, anon, authenticated;
grant execute on function public.fulfill_paystack_charge(text,uuid,text,integer,text,text,text,text) to service_role;

-- ── 5. Refund / chargeback reversal ─────────────────────────
create or replace function public.reverse_paystack_charge(
  p_reference text, p_reversal_key text, p_kind text, p_amount integer default null
) returns jsonb
language plpgsql security invoker
set search_path = ''
set timezone = 'UTC'
as $$
declare
  v_user_id uuid;
  v_profile public.profiles%rowtype;
  v_charge public.paystack_transactions%rowtype;
  v_prior public.paystack_reversals%rowtype;
  v_period interval;
  v_start timestamptz;
  v_end timestamptz;
  v_remaining integer;
  v_amount integer;
  v_revoke interval := interval '0';
  v_prev timestamptz;
  v_new timestamptz;
  v_plan text;
  v_downgraded boolean := false;
  v_status text;
  v_commissions integer := 0;
  v_paid_out boolean := false;
begin
  if p_reversal_key is null or length(p_reversal_key) < 1 or length(p_reversal_key) > 300 then
    raise exception 'Invalid reversal key';
  end if;
  if p_kind is null or p_kind not in ('refund', 'chargeback') then raise exception 'Invalid reversal kind'; end if;
  if p_amount is not null and p_amount <= 0 then raise exception 'Invalid reversal amount'; end if;
  if p_reference is null or p_reference !~ '^[A-Za-z0-9_-]{1,200}$' then
    return jsonb_build_object('status', 'charge_not_found');
  end if;

  -- Same lock order as fulfilment: profile first, then the ledger row.
  select user_id into v_user_id from public.paystack_transactions where reference = p_reference;
  if not found then return jsonb_build_object('status', 'charge_not_found'); end if;
  if v_user_id is not null then
    select * into v_profile from public.profiles where id = v_user_id for update;
  end if;
  select * into v_charge from public.paystack_transactions where reference = p_reference for update;

  select * into v_prior from public.paystack_reversals where reversal_key = p_reversal_key;
  if found then
    return jsonb_build_object('status', 'duplicate', 'user_id', v_prior.user_id,
      'revoked_seconds', v_prior.revoked_seconds, 'new_expires_at', v_prior.new_expires_at,
      'downgraded', v_prior.downgraded);
  end if;

  v_period := case v_charge.selection when 'daily' then interval '24 hours'
    when 'pro_annual' then interval '1 year' else interval '1 month' end;
  v_remaining := greatest(coalesce(v_charge.amount, 0) - v_charge.reversed_amount, 0);
  v_amount := least(coalesce(p_amount, v_remaining), v_remaining);

  -- needs_review charges never granted anything, so there is nothing to revoke.
  if v_charge.status <> 'needs_review' and v_amount > 0 then
    v_start := coalesce(v_charge.period_start, v_charge.created_at);
    v_end := coalesce(v_charge.period_end, v_charge.created_at + v_period);
    v_revoke := greatest(v_end - greatest(now(), v_start), interval '0')
      * (v_amount::float8 / v_remaining);
  end if;

  v_prev := v_profile.plan_expires_at;
  if v_profile.id is not null and v_profile.role <> 'admin' and v_profile.plan in ('daily', 'pro')
    and v_revoke > interval '0' and v_prev is not null and v_prev > now() then
    -- Later charges were stacked after this one: slide them back so their
    -- own paid length is preserved.
    update public.paystack_transactions
      set period_start = period_start - v_revoke, period_end = period_end - v_revoke
      where user_id = v_user_id and reference <> p_reference
        and period_start is not null and period_start >= v_end;
    v_new := v_prev - v_revoke;
    if v_new <= now() then
      v_new := now();
      v_downgraded := true;
      update public.profiles set plan = 'free', plan_expires_at = v_new, updated_at = now() where id = v_user_id;
      update public.subscriptions set status = 'expired', current_period_end = v_new, updated_at = now()
        where user_id = v_user_id and status <> 'expired';
    else
      select t.plan into v_plan from public.paystack_transactions t
        where t.user_id = v_user_id and t.reference <> p_reference
          and t.status in ('paid', 'partially_reversed')
          and t.period_end is not null and t.period_end > now()
        order by t.period_end desc limit 1;
      update public.profiles set plan = coalesce(v_plan, plan), plan_expires_at = v_new, updated_at = now()
        where id = v_user_id;
      update public.subscriptions set current_period_end = v_new, updated_at = now()
        where user_id = v_user_id and current_period_end > v_new;
    end if;
  else
    v_revoke := interval '0';
    v_new := v_prev;
  end if;

  v_status := case
    when v_amount = 0 then v_charge.status
    when v_charge.reversed_amount + v_amount >= coalesce(v_charge.amount, 0)
      then case p_kind when 'refund' then 'refunded' else 'charged_back' end
    else 'partially_reversed' end;
  update public.paystack_transactions set
    status = v_status,
    reversed_amount = reversed_amount + v_amount,
    reversed_at = now(),
    period_end = case when period_end is null then null else period_end - v_revoke end
  where reference = p_reference;

  if v_status in ('refunded', 'charged_back') then
    update public.agent_commissions set status = 'reversed'
      where paystack_reference = p_reference and status in ('pending', 'approved');
    get diagnostics v_commissions = row_count;
    v_paid_out := exists (select 1 from public.agent_commissions
      where paystack_reference = p_reference and status = 'paid');
  end if;

  insert into public.paystack_reversals(reversal_key, reference, kind, user_id, amount,
    revoked_seconds, previous_expires_at, new_expires_at, downgraded)
  values (p_reversal_key, p_reference, p_kind, v_user_id, v_amount,
    floor(extract(epoch from v_revoke))::bigint, v_prev, v_new, v_downgraded);

  return jsonb_build_object('status', 'reversed', 'user_id', v_user_id, 'charge_status', v_status,
    'amount', v_amount, 'revoked_seconds', floor(extract(epoch from v_revoke))::bigint,
    'previous_expires_at', v_prev, 'new_expires_at', v_new, 'downgraded', v_downgraded,
    'is_admin', coalesce(v_profile.role = 'admin', false),
    'commissions_reversed', v_commissions, 'commission_paid_out', v_paid_out);
end;
$$;
revoke all on function public.reverse_paystack_charge(text,text,text,integer) from public, anon, authenticated;
grant execute on function public.reverse_paystack_charge(text,text,text,integer) to service_role;

-- ── 6. Admin restore: extend, never shorten ─────────────────
create or replace function public.admin_restore_entitlement(p_user_id uuid, p_selection text)
returns jsonb
language plpgsql security invoker
set search_path = ''
set timezone = 'UTC'
as $$
declare
  v_profile public.profiles%rowtype;
  v_existing public.subscriptions%rowtype;
  v_period interval;
  v_tier text;
  v_billing text;
  v_active boolean;
  v_expiry timestamptz;
begin
  v_period := case p_selection when 'daily' then interval '24 hours'
    when 'pro' then interval '1 month' when 'pro_annual' then interval '1 year' end;
  if v_period is null then raise exception 'Invalid plan'; end if;
  select * into v_profile from public.profiles where id = p_user_id for update;
  if not found then raise exception 'User not found'; end if;
  if v_profile.role = 'admin' or v_profile.plan = 'admin' then
    raise exception 'Cannot restore subscription for an admin';
  end if;
  select * into v_existing from public.subscriptions where user_id = p_user_id;

  v_active := v_profile.plan in ('daily', 'pro') and v_profile.plan_expires_at > now();
  v_expiry := case when v_active then v_profile.plan_expires_at else now() end + v_period;
  v_tier := case when p_selection = 'daily' then 'daily' else 'pro' end;
  v_billing := case p_selection when 'daily' then 'daily' when 'pro_annual' then 'annually' else 'monthly' end;
  -- Restoring a Day Pass on top of active Pro adds the time as Pro.
  if v_active and v_profile.plan = 'pro' and v_tier = 'daily' then
    v_tier := 'pro';
    v_billing := coalesce(nullif(v_existing.billing, 'daily'), 'monthly');
  end if;

  update public.profiles set plan = v_tier, plan_expires_at = v_expiry, updated_at = now()
    where id = p_user_id;
  insert into public.subscriptions(user_id, plan, billing, status, paystack_reference,
    current_period_start, current_period_end, currency, price)
  values (p_user_id, v_tier, v_billing, 'active',
    'admin-restore-' || replace(gen_random_uuid()::text, '-', ''), now(), v_expiry, 'NGN',
    case p_selection when 'daily' then 500 when 'pro' then 2999 else 29999 end)
  on conflict (user_id) do update set
    plan = excluded.plan, billing = excluded.billing, status = 'active',
    -- Keep the link to a real Paystack charge if there is one.
    paystack_reference = coalesce(public.subscriptions.paystack_reference, excluded.paystack_reference),
    current_period_start = case when v_active then public.subscriptions.current_period_start
      else excluded.current_period_start end,
    current_period_end = excluded.current_period_end,
    currency = excluded.currency, price = excluded.price, updated_at = now();

  return jsonb_build_object('plan', v_tier, 'billing', v_billing, 'expires_at', v_expiry,
    'previous_plan', v_profile.plan, 'previous_expires_at', v_profile.plan_expires_at,
    'extended_existing', v_active);
end;
$$;
revoke all on function public.admin_restore_entitlement(uuid,text) from public, anon, authenticated;
grant execute on function public.admin_restore_entitlement(uuid,text) to service_role;
