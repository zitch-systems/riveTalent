#!/usr/bin/env node

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const migration = await readFile(
  new URL('../supabase/payment_fulfillment.sql', import.meta.url),
  'utf8',
);

// v80 supersedes fulfill_paystack_charge and adds reversal / commission /
// admin-restore RPCs. Applied after payment_fulfillment.sql, as in production.
const migrationV80 = process.env.SKIP_V80 ? '' : await readFile(
  new URL('../supabase/migration_v80_payment_reversals.sql', import.meta.url),
  'utf8',
);

const USER_ID = '11111111-1111-4111-8111-111111111111';
const SECOND_USER_ID = '22222222-2222-4222-8222-222222222222';
const UNKNOWN_USER_ID = '99999999-9999-4999-8999-999999999999';
const AGENT_ID = '33333333-3333-4333-8333-333333333333';

const db = new PGlite();

async function scalar(sql, params = []) {
  const { rows } = await db.query(sql, params);
  return Object.values(rows[0])[0];
}

async function resetData() {
  await db.exec(`
    truncate table ${migrationV80 ? 'public.paystack_reversals,' : ''} public.agent_commissions,
      public.paystack_transactions, public.subscriptions,
      public.profiles, public.paystack_webhook_events restart identity;
  `);
}

async function insertProfile({
  id = USER_ID,
  role = 'user',
  plan = 'free',
  expiresAt = null,
} = {}) {
  await db.query(
    `insert into public.profiles(id, role, plan, plan_expires_at)
     values ($1, $2, $3, $4)`,
    [id, role, plan, expiresAt],
  );
}

async function asRole(role, operation) {
  await db.exec(`set role ${role}`);
  try {
    return await operation();
  } finally {
    await db.exec('reset role');
  }
}

async function fulfill({
  reference = 'ref_test',
  userId = USER_ID,
  selection = 'pro',
  amount = 299900,
  currency = 'NGN',
  customerCode = null,
  subscriptionCode = null,
  emailToken = null,
} = {}, role = 'service_role') {
  return asRole(role, async () => {
    const { rows } = await db.query(
      `select public.fulfill_paystack_charge(
        $1::text, $2::uuid, $3::text, $4::integer, $5::text,
        $6::text, $7::text, $8::text
      ) as result`,
      [
        reference, userId, selection, amount, currency,
        customerCode, subscriptionCode, emailToken,
      ],
    );
    return rows[0].result;
  });
}

await db.exec(`
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls; -- as on Supabase

  create table public.profiles (
    id uuid primary key,
    role text not null default 'user',
    plan text not null default 'free',
    plan_expires_at timestamptz,
    referred_by uuid,
    email text,
    name text,
    updated_at timestamptz not null default now()
  );

  create table public.paystack_transactions (
    id bigint generated always as identity primary key,
    reference text not null unique,
    user_id uuid not null,
    plan text not null,
    selection text not null,
    amount integer not null,
    currency text not null,
    created_at timestamptz not null default now()
  );

  create table public.subscriptions (
    id bigint generated always as identity primary key,
    user_id uuid not null unique,
    plan text not null,
    billing text not null,
    status text not null,
    paystack_reference text not null unique,
    paystack_customer_code text,
    paystack_subscription_code text,
    paystack_email_token text,
    current_period_start timestamptz not null,
    current_period_end timestamptz not null,
    currency text not null,
    price numeric not null,
    updated_at timestamptz not null default now()
  );

  create table public.paystack_webhook_events (
    event_id text primary key,
    processed boolean not null default true
  );

  create table public.agent_commissions (
    id bigint generated always as identity primary key,
    agent_id uuid,
    agent_email text,
    agent_name text,
    referred_user_id uuid,
    plan text not null,
    billing text,
    amount numeric(12,2) not null default 0,
    currency text not null default 'NGN',
    commission_rate numeric(5,2) not null default 0,
    commission_amount numeric(12,2) not null default 0,
    paystack_reference text,
    status text not null default 'pending'
      check (status in ('pending','approved','paid','reversed'))
  );
  create unique index agent_commissions_reference_key
    on public.agent_commissions (paystack_reference) where paystack_reference is not null;

  grant select, insert, update on public.profiles,
    public.paystack_transactions, public.subscriptions, public.agent_commissions to service_role;
  grant usage, select on all sequences in schema public to service_role;
`);

await db.exec(migration);
if (migrationV80) await db.exec(migrationV80);
await db.exec(`
  create schema auth;
  create function auth.uid() returns uuid language sql as
    'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
  create function auth.role() returns text language sql as
    'select nullif(current_setting(''request.jwt.claim.role'', true), '''')';
  grant usage on schema auth to authenticated, service_role;
  alter table public.profiles add column suspended boolean default false;
  alter table public.profiles add column commission_rate numeric not null default 0;
  grant insert, select on public.profiles to authenticated;
`);
await db.exec(await readFile(new URL('../supabase/subscription_expiry.sql', import.meta.url), 'utf8'));
await db.exec(await readFile(new URL('../supabase/profile_insert_guard.sql', import.meta.url), 'utf8'));

async function expire(role = 'service_role') {
  return asRole(role, () => scalar('select public.expire_subscriptions(500)'));
}


test('payment fulfillment SQL regression suite', async (t) => {
  await t.test('migration changes new webhook events to unprocessed', async () => {
    await resetData();
    await db.exec(`insert into public.paystack_webhook_events(event_id) values ('evt_1')`);
    assert.equal(
      await scalar(`select processed from public.paystack_webhook_events where event_id = 'evt_1'`),
      false,
    );
  });

  await t.test('first valid charge credits the profile, ledger, and subscription', async () => {
    await resetData();
    await insertProfile();

    const result = await fulfill({
      reference: 'first_credit',
      customerCode: 'CUS_1',
      subscriptionCode: 'SUB_1',
      emailToken: 'EMAIL_1',
    });

    assert.equal(result.credited, true);
    assert.equal(result.plan, 'pro');
    assert.equal(await scalar(`select plan from public.profiles where id = '${USER_ID}'`), 'pro');
    assert.equal(await scalar(`select count(*)::int from public.paystack_transactions`), 1);
    assert.equal(await scalar(`select count(*)::int from public.subscriptions`), 1);
    assert.equal(await scalar(`select price = 2999 as price_matches from public.subscriptions`), true);
    assert.equal(await scalar(`select billing from public.subscriptions`), 'monthly');
  });

  await t.test('a duplicate reference is idempotent and does not extend access twice', async () => {
    await resetData();
    await insertProfile();

    const first = await fulfill({ reference: 'same_reference' });
    const duplicate = await fulfill({ reference: 'same_reference' });

    assert.equal(first.credited, true);
    assert.equal(duplicate.credited, false);
    assert.equal(new Date(duplicate.expires_at).getTime(), new Date(first.expires_at).getTime());
    assert.equal(await scalar(`select count(*)::int from public.paystack_transactions`), 1);
    assert.equal(await scalar(`select count(*)::int from public.subscriptions`), 1);
  });

  await t.test('the same reference cannot be claimed by a different user', async () => {
    await resetData();
    await insertProfile();
    await insertProfile({ id: SECOND_USER_ID });
    await fulfill({ reference: 'owned_reference' });

    await assert.rejects(
      fulfill({ reference: 'owned_reference', userId: SECOND_USER_ID }),
      /Payment account mismatch/,
    );
    assert.equal(await scalar(`select count(*)::int from public.paystack_transactions`), 1);
    assert.equal(await scalar(`select count(*)::int from public.subscriptions`), 1);
    assert.deepEqual(
      (await db.query(`select plan, plan_expires_at from public.profiles where id = $1`, [SECOND_USER_ID])).rows[0],
      { plan: 'free', plan_expires_at: null },
    );
  });

  await t.test('a legacy subscription is ledger-backfilled without extending entitlement', async () => {
    await resetData();
    const existingExpiry = new Date(Date.now() + 20 * 86_400_000).toISOString();
    const periodStart = new Date(Date.now() - 10 * 86_400_000).toISOString();
    await insertProfile({ plan: 'pro', expiresAt: existingExpiry });
    await db.query(
      `insert into public.subscriptions(
        user_id, plan, billing, status, paystack_reference,
        current_period_start, current_period_end, currency, price
      ) values ($1, 'pro', 'monthly', 'active', $2, $3, $4, 'NGN', 2999)`,
      [USER_ID, 'legacy_reference', periodStart, existingExpiry],
    );

    const result = await fulfill({ reference: 'legacy_reference' });

    assert.equal(result.credited, false);
    assert.equal(new Date(result.expires_at).getTime(), new Date(existingExpiry).getTime());
    assert.equal(await scalar(`select count(*)::int from public.paystack_transactions`), 1);
    assert.equal(await scalar(`select count(*)::int from public.subscriptions`), 1);
    assert.equal(
      (await scalar(`select plan_expires_at from public.profiles where id = '${USER_ID}'`)).getTime(),
      new Date(existingExpiry).getTime(),
    );
    assert.equal(
      (await scalar(`select current_period_end from public.subscriptions`)).getTime(),
      new Date(existingExpiry).getTime(),
    );
  });

  await t.test('an old duplicate cannot replay after a later renewal', async () => {
    await resetData();
    await insertProfile();

    const first = await fulfill({ reference: 'older_payment' });
    const renewal = await fulfill({ reference: 'newer_payment' });
    const replay = await fulfill({ reference: 'older_payment' });
    const storedExpiry = await scalar(`select plan_expires_at from public.profiles where id = '${USER_ID}'`);

    assert.equal(first.credited, true);
    assert.equal(renewal.credited, true);
    assert.equal(replay.credited, false);
    assert.equal(new Date(replay.expires_at).getTime(), new Date(renewal.expires_at).getTime());
    assert.equal(storedExpiry.getTime(), new Date(renewal.expires_at).getTime());
    assert.equal(await scalar(`select count(*)::int from public.paystack_transactions`), 2);
    assert.equal(await scalar(`select count(*)::int from public.subscriptions`), 1);
    assert.equal(await scalar(`select paystack_reference from public.subscriptions`), 'newer_payment');
  });

  await t.test('distinct successful payments preserve and extend remaining paid time', async () => {
    await resetData();
    await insertProfile();

    const first = await fulfill({ reference: 'monthly_one' });
    const second = await fulfill({ reference: 'monthly_two' });
    const extensionDays = (
      new Date(second.expires_at).getTime() - new Date(first.expires_at).getTime()
    ) / 86_400_000;

    assert.equal(first.credited, true);
    assert.equal(second.credited, true);
    assert.ok(extensionDays >= 28 && extensionDays <= 31, `unexpected extension: ${extensionDays} days`);
    assert.equal(await scalar(`select count(*)::int from public.paystack_transactions`), 2);
    assert.equal(await scalar(`select count(*)::int from public.subscriptions`), 1);
  });

  await t.test('subscription failure rolls back ledger and profile, then the same charge can retry', async () => {
    await resetData();
    await insertProfile();
    await db.exec(`
      alter table public.subscriptions
        add constraint force_subscription_failure check (false);
    `);

    await assert.rejects(
      fulfill({ reference: 'retry_after_rollback' }),
      (error) => error?.code === '23514',
    );
    assert.equal(await scalar(`select count(*)::int from public.paystack_transactions`), 0);
    assert.equal(await scalar(`select count(*)::int from public.subscriptions`), 0);
    assert.deepEqual(
      (await db.query(`select plan, plan_expires_at from public.profiles where id = $1`, [USER_ID])).rows[0],
      { plan: 'free', plan_expires_at: null },
    );

    await db.exec(`alter table public.subscriptions drop constraint force_subscription_failure`);
    const retried = await fulfill({ reference: 'retry_after_rollback' });
    assert.equal(retried.credited, true);
    assert.equal(await scalar(`select count(*)::int from public.paystack_transactions`), 1);
    assert.equal(await scalar(`select plan from public.profiles where id = '${USER_ID}'`), 'pro');
  });

  await t.test('an unknown user fails before creating any payment records', async () => {
    await resetData();

    await assert.rejects(
      fulfill({ reference: 'orphan_charge', userId: UNKNOWN_USER_ID }),
      /Payment account not found/,
    );
    assert.equal(await scalar(`select count(*)::int from public.paystack_transactions`), 0);
    assert.equal(await scalar(`select count(*)::int from public.subscriptions`), 0);
  });

  await t.test('bad amount and currency are rejected without writes', async () => {
    for (const badCharge of [
      { reference: 'underpaid', amount: 299799 },
      { reference: 'overpaid', amount: 300001 },
      { reference: 'wrong_currency', currency: 'USD' },
    ]) {
      await resetData();
      await insertProfile();
      await assert.rejects(
        fulfill(badCharge),
        /Invalid payment plan, amount or currency/,
      );
      assert.equal(await scalar(`select count(*)::int from public.paystack_transactions`), 0);
      assert.equal(await scalar(`select count(*)::int from public.subscriptions`), 0);
      assert.equal(await scalar(`select plan from public.profiles where id = '${USER_ID}'`), 'free');
    }
  });

  await t.test('all configured plan prices and the 100-kobo tolerance boundary are accepted', async () => {
    const validCharges = [
      { reference: 'daily_price', selection: 'daily', amount: 50000, plan: 'daily', billing: 'daily' },
      { reference: 'pro_price', selection: 'pro', amount: 299900, plan: 'pro', billing: 'monthly' },
      { reference: 'annual_price', selection: 'pro_annual', amount: 2999900, plan: 'pro', billing: 'annually' },
      { reference: 'lower_tolerance', selection: 'pro', amount: 299800, plan: 'pro', billing: 'monthly' },
      { reference: 'upper_tolerance', selection: 'pro', amount: 300000, plan: 'pro', billing: 'monthly' },
    ];

    for (const charge of validCharges) {
      await resetData();
      await insertProfile();
      const result = await fulfill(charge);
      assert.equal(result.credited, true);
      assert.equal(result.plan, charge.plan);
      assert.equal(await scalar(`select billing from public.subscriptions`), charge.billing);
      assert.equal(await scalar(`select amount from public.paystack_transactions`), charge.amount);
    }
  });

  await t.test('a delayed lower-tier charge cannot downgrade active Pro access; it is queued for review (B3)', async () => {
    await resetData();
    const proExpiry = new Date(Date.now() + 7 * 86_400_000).toISOString();
    await insertProfile({ plan: 'pro', expiresAt: proExpiry });

    const first = await fulfill({ reference: 'late_daily', selection: 'daily', amount: 50000 });
    assert.equal(first.credited, false);
    assert.equal(first.review, true);
    assert.equal(first.status, 'needs_review');
    const profile = (
      await db.query(`select plan, plan_expires_at from public.profiles where id = $1`, [USER_ID])
    ).rows[0];
    assert.equal(profile.plan, 'pro');
    assert.equal(profile.plan_expires_at.getTime(), new Date(proExpiry).getTime());
    assert.equal(await scalar(`select status from public.paystack_transactions where reference = 'late_daily'`), 'needs_review');
    assert.equal(await scalar(`select count(*)::int from public.subscriptions`), 0);

    // Webhook / reconcile retries are a quiet no-op, not a repeated error or alert.
    const retry = await fulfill({ reference: 'late_daily', selection: 'daily', amount: 50000 });
    assert.equal(retry.credited, false);
    assert.equal(retry.review, undefined);
    assert.equal(retry.status, 'needs_review');
    assert.equal(await scalar(`select count(*)::int from public.paystack_transactions`), 1);
  });

  await t.test('admin entitlement is preserved while the payment is recorded', async () => {
    await resetData();
    await insertProfile({ role: 'admin', plan: 'admin' });

    const result = await fulfill({
      reference: 'admin_daily',
      selection: 'daily',
      amount: 50000,
    });

    assert.equal(result.credited, true);
    assert.equal(await scalar(`select plan from public.profiles where id = '${USER_ID}'`), 'admin');
    assert.equal(await scalar(`select plan from public.subscriptions`), 'daily');
    assert.equal(await scalar(`select count(*)::int from public.paystack_transactions`), 1);
  });

  await t.test('anon and authenticated roles cannot invoke the fulfillment RPC', async () => {
    for (const role of ['anon', 'authenticated']) {
      await resetData();
      await insertProfile();
      await assert.rejects(
        fulfill({ reference: `forbidden_${role}` }, role),
        (error) => error?.code === '42501' && /permission denied for function/.test(error.message),
      );
      assert.equal(await scalar(`select count(*)::int from public.paystack_transactions`), 0);
      assert.equal(await scalar(`select plan from public.profiles where id = '${USER_ID}'`), 'free');
    }
  });
});

test('atomic expiry and profile insert guards', async (t) => {
  async function lapsed(selection = 'pro', age = '2 days', role = 'user') {
    await resetData();
    await insertProfile({ role, plan: role === 'admin' ? 'admin' : 'free' });
    await fulfill({ selection, amount: selection === 'daily' ? 50000 : 299900 });
    await db.exec(`update public.subscriptions set current_period_end = now() - interval '${age}';
      update public.profiles set plan_expires_at = now() - interval '${age}'`);
  }

  await t.test('expires daily and pro atomically and is replay-safe', async () => {
    for (const selection of ['daily', 'pro']) {
      await lapsed(selection);
      assert.deepEqual(await expire(), { expiredDayPasses: selection === 'daily' ? 1 : 0,
        expiredPro: selection === 'pro' ? 1 : 0 });
      assert.equal(await scalar('select status from public.subscriptions'), 'expired');
      assert.equal(await scalar('select plan from public.profiles'), 'free');
      assert.deepEqual(await expire(), { expiredDayPasses: 0, expiredPro: 0 });
    }
  });

  await t.test('preserves Pro during the 24-hour grace period', async () => {
    await lapsed('pro', '12 hours');
    assert.deepEqual(await expire(), { expiredDayPasses: 0, expiredPro: 0 });
    assert.equal(await scalar('select plan from public.profiles'), 'pro');
  });

  await t.test('renewed entitlement remains active when expiry runs', async () => {
    await lapsed();
    await fulfill({ reference: 'renewal_after_lapse' });
    assert.deepEqual(await expire(), { expiredDayPasses: 0, expiredPro: 0 });
    assert.equal(await scalar('select status from public.subscriptions'), 'active');
    assert.equal(await scalar('select plan from public.profiles'), 'pro');
  });

  await t.test('profile write failure rolls subscription expiry back', async () => {
    await lapsed();
    await db.exec(`create function fail_downgrade() returns trigger language plpgsql as $$
      begin if new.plan = 'free' then raise exception 'test downgrade failure'; end if;
      return new; end; $$;
      create trigger reject_downgrade before update on profiles
      for each row execute function fail_downgrade();`);
    try {
      await assert.rejects(expire(), /test downgrade failure/);
      assert.equal(await scalar('select status from public.subscriptions'), 'active');
      assert.equal(await scalar('select plan from public.profiles'), 'pro');
    } finally {
      await db.exec('drop trigger reject_downgrade on profiles; drop function fail_downgrade();');
    }
  });

  await t.test('admin profile is preserved and users cannot call expiry', async () => {
    await lapsed('daily', '2 days', 'admin');
    await expire();
    assert.equal(await scalar('select plan from public.profiles'), 'admin');
    for (const role of ['anon', 'authenticated']) {
      await assert.rejects(expire(role), /permission denied for function/);
    }
  });

  await t.test('end users cannot insert privileged profiles; normal signup still works', async () => {
    await resetData();
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [USER_ID]);
    await db.exec("select set_config('request.jwt.claim.role', 'authenticated', false)");
    try {
      for (const fields of ["role='admin'", "plan='pro'", "plan_expires_at=now()", "suspended=true", "commission_rate=50"]) {
        const [column, value] = fields.split('=');
        await assert.rejects(asRole('authenticated', () => db.exec(
          `insert into profiles(id, ${column}) values ('${USER_ID}', ${value})`
        )), /Privileged profile fields/);
      }
      await asRole('authenticated', () => insertProfile());
      assert.equal(await scalar('select role from profiles'), 'user');
      assert.equal(await scalar('select plan from profiles'), 'free');
    } finally {
      await db.exec("select set_config('request.jwt.claim.sub', '', false); select set_config('request.jwt.claim.role', '', false)");
    }
  });
});

async function reverse({ reference, key, kind = 'refund', amount = null }, role = 'service_role') {
  return asRole(role, async () => {
    const { rows } = await db.query(
      `select public.reverse_paystack_charge($1::text, $2::text, $3::text, $4::integer) as result`,
      [reference, key, kind, amount],
    );
    return rows[0].result;
  });
}

async function restore(userId, selection, role = 'service_role') {
  return asRole(role, async () => {
    const { rows } = await db.query(
      `select public.admin_restore_entitlement($1::uuid, $2::text) as result`,
      [userId, selection],
    );
    return rows[0].result;
  });
}

async function profileRow(id = USER_ID) {
  return (await db.query(`select plan, plan_expires_at from public.profiles where id = $1`, [id])).rows[0];
}

const DAY = 86_400_000;
const daysFromNow = (ms) => (ms - Date.now()) / DAY;

test('refunds and chargebacks revoke the entitlement they granted (B2)', async (t) => {
  await t.test('a full refund of the only charge downgrades to free and marks the ledger', async () => {
    await resetData();
    await insertProfile();
    await fulfill({ reference: 'refund_me' });

    const result = await reverse({ reference: 'refund_me', key: 'refund:1' });

    assert.equal(result.status, 'reversed');
    assert.equal(result.downgraded, true);
    assert.equal(result.charge_status, 'refunded');
    const profile = await profileRow();
    assert.equal(profile.plan, 'free');
    assert.ok(profile.plan_expires_at.getTime() <= Date.now() + 1000);
    assert.equal(await scalar(`select status from public.subscriptions`), 'expired');
    assert.equal(await scalar(`select status from public.paystack_transactions`), 'refunded');
    assert.equal(await scalar(`select count(*)::int from public.paystack_reversals`), 1);
  });

  await t.test('a webhook retry of the same refund is idempotent', async () => {
    await resetData();
    await insertProfile();
    await fulfill({ reference: 'pay_a' });
    await fulfill({ reference: 'pay_b' });

    const first = await reverse({ reference: 'pay_a', key: 'refund:retry' });
    const afterFirst = (await profileRow()).plan_expires_at.getTime();
    const retry = await reverse({ reference: 'pay_a', key: 'refund:retry' });

    assert.equal(first.status, 'reversed');
    assert.equal(retry.status, 'duplicate');
    assert.equal((await profileRow()).plan_expires_at.getTime(), afterFirst);
    assert.equal(await scalar(`select count(*)::int from public.paystack_reversals`), 1);
    assert.equal(await scalar(`select reversed_amount from public.paystack_transactions where reference = 'pay_a'`), 299900);
  });

  await t.test('refunding the older of two stacked charges keeps the newer paid period', async () => {
    await resetData();
    await insertProfile();
    await fulfill({ reference: 'older' });
    const newer = await fulfill({ reference: 'newer' });
    const stackedDays = daysFromNow(new Date(newer.expires_at).getTime());

    await reverse({ reference: 'older', key: 'refund:older' });

    const profile = await profileRow();
    assert.equal(profile.plan, 'pro');
    const remaining = daysFromNow(profile.plan_expires_at.getTime());
    assert.ok(stackedDays > 55, `stacked ${stackedDays}`);
    assert.ok(remaining >= 27 && remaining <= 32, `newer month should survive, got ${remaining} days`);
    // The newer charge's window slid back so a later refund of it is exact.
    await reverse({ reference: 'newer', key: 'refund:newer' });
    assert.equal((await profileRow()).plan, 'free');
  });

  await t.test('refunding an old, already-consumed charge does not touch a newer period', async () => {
    await resetData();
    await insertProfile();
    await fulfill({ reference: 'consumed' });
    // Pretend the first charge's month was used up 40 days ago and the user lapsed.
    await db.exec(`update public.paystack_transactions
      set created_at = now() - interval '70 days',
          period_start = now() - interval '70 days', period_end = now() - interval '40 days'
      where reference = 'consumed';
      update public.profiles set plan = 'free', plan_expires_at = now() - interval '40 days'`);
    const fresh = await fulfill({ reference: 'fresh' });

    const result = await reverse({ reference: 'consumed', key: 'refund:consumed' });

    assert.equal(result.status, 'reversed');
    assert.equal(result.revoked_seconds, 0);
    const profile = await profileRow();
    assert.equal(profile.plan, 'pro');
    assert.equal(profile.plan_expires_at.getTime(), new Date(fresh.expires_at).getTime());
    assert.equal(await scalar(`select status from public.paystack_transactions where reference = 'consumed'`), 'refunded');
  });

  await t.test('a partial refund pulls back a proportional share, never below now', async () => {
    await resetData();
    await insertProfile();
    const paid = await fulfill({ reference: 'half' });
    const before = daysFromNow(new Date(paid.expires_at).getTime());

    const result = await reverse({ reference: 'half', key: 'refund:half1', amount: 149950 });

    assert.equal(result.charge_status, 'partially_reversed');
    const after = daysFromNow((await profileRow()).plan_expires_at.getTime());
    assert.ok(Math.abs(after - before / 2) < 0.1, `expected ~${before / 2}, got ${after}`);
    const second = await reverse({ reference: 'half', key: 'refund:half2', amount: 149950 });
    assert.equal(second.charge_status, 'refunded');
    assert.equal((await profileRow()).plan, 'free');
  });

  await t.test('a chargeback after a refund of the same charge revokes nothing twice', async () => {
    await resetData();
    await insertProfile();
    await fulfill({ reference: 'twice_a' });
    await fulfill({ reference: 'twice_b' });
    await reverse({ reference: 'twice_a', key: 'refund:x' });
    const mid = (await profileRow()).plan_expires_at.getTime();
    const cb = await reverse({ reference: 'twice_a', key: 'dispute:y', kind: 'chargeback' });
    assert.equal(cb.amount, 0);
    assert.equal(cb.revoked_seconds, 0);
    assert.equal((await profileRow()).plan_expires_at.getTime(), mid);
    assert.equal(await scalar(`select status from public.paystack_transactions where reference = 'twice_a'`), 'refunded');
  });

  await t.test('chargeback reverses a pending commission and flags a paid-out one', async () => {
    await resetData();
    await insertProfile({ id: AGENT_ID, role: 'agent' });
    await insertProfile();
    await db.query(`update public.profiles set referred_by = $1 where id = $2`, [AGENT_ID, USER_ID]);
    await fulfill({ reference: 'cb_pending' });
    const cb = await reverse({ reference: 'cb_pending', key: 'dispute:1', kind: 'chargeback' });
    assert.equal(cb.charge_status, 'charged_back');
    assert.equal(cb.commissions_reversed, 1);
    assert.equal(await scalar(`select status from public.agent_commissions where paystack_reference = 'cb_pending'`), 'reversed');

    await fulfill({ reference: 'cb_paid' });
    await db.exec(`update public.agent_commissions set status = 'paid' where paystack_reference = 'cb_paid'`);
    const paidOut = await reverse({ reference: 'cb_paid', key: 'dispute:2', kind: 'chargeback' });
    assert.equal(paidOut.commission_paid_out, true);
  });

  await t.test('unknown charges, admins and needs_review charges are handled without entitlement changes', async () => {
    await resetData();
    assert.deepEqual(await reverse({ reference: 'never_seen', key: 'refund:none' }), { status: 'charge_not_found' });

    await insertProfile({ role: 'admin', plan: 'admin' });
    await fulfill({ reference: 'admin_paid' });
    const adminResult = await reverse({ reference: 'admin_paid', key: 'refund:admin' });
    assert.equal(adminResult.status, 'reversed');
    assert.equal((await profileRow()).plan, 'admin');

    await resetData();
    const proExpiry = new Date(Date.now() + 7 * DAY);
    await insertProfile({ plan: 'pro', expiresAt: proExpiry.toISOString() });
    await fulfill({ reference: 'review_me', selection: 'daily', amount: 50000 });
    const reviewRefund = await reverse({ reference: 'review_me', key: 'refund:review' });
    assert.equal(reviewRefund.revoked_seconds, 0);
    assert.equal(reviewRefund.charge_status, 'refunded');
    assert.equal((await profileRow()).plan_expires_at.getTime(), proExpiry.getTime());
  });

  await t.test('only the service role can reverse charges', async () => {
    await resetData();
    await insertProfile();
    await fulfill({ reference: 'guarded' });
    for (const role of ['anon', 'authenticated']) {
      await assert.rejects(reverse({ reference: 'guarded', key: `refund:${role}` }, role), /permission denied for function/);
    }
    assert.equal((await profileRow()).plan, 'pro');
  });
});

test('referral commission is recorded from every crediting path (R2)', async (t) => {
  async function referredUser({ rate = 10 } = {}) {
    await resetData();
    await insertProfile({ id: AGENT_ID, role: 'agent' });
    await db.query(`update public.profiles set commission_rate = $1, email = 'agent@example.com', name = 'Agent' where id = $2`, [rate, AGENT_ID]);
    await insertProfile();
    await db.query(`update public.profiles set referred_by = $1 where id = $2`, [AGENT_ID, USER_ID]);
  }

  await t.test('the first crediting call records the commission atomically', async () => {
    await referredUser();
    await fulfill({ reference: 'edge_first' });
    const row = (await db.query(`select * from public.agent_commissions`)).rows[0];
    assert.equal(row.agent_id, AGENT_ID);
    assert.equal(row.paystack_reference, 'edge_first');
    assert.equal(Number(row.amount), 2999);
    assert.equal(Number(row.commission_amount), 299.9);
    assert.equal(row.billing, 'monthly');
    assert.equal(row.agent_email, 'agent@example.com');
  });

  await t.test('a second caller (credited:false) backfills a missing commission exactly once', async () => {
    await referredUser();
    await fulfill({ reference: 'backfill' });
    await db.exec(`delete from public.agent_commissions`); // credited by pre-v80 code
    const again = await fulfill({ reference: 'backfill' });
    const third = await fulfill({ reference: 'backfill' });
    assert.equal(again.credited, false);
    assert.equal(third.credited, false);
    assert.equal(await scalar(`select count(*)::int from public.agent_commissions`), 1);
  });

  await t.test('the RPC is idempotent per reference and skips non-agents and review charges', async () => {
    await referredUser();
    await fulfill({ reference: 'idem' });
    const dup = await asRole('service_role', () => scalar(`select public.record_referral_commission('idem')`));
    assert.deepEqual(dup, { recorded: false, reason: 'already_recorded' });

    await db.exec(`update public.profiles set role = 'user' where id = '${AGENT_ID}'`);
    await fulfill({ reference: 'demoted' });
    assert.equal(await scalar(`select count(*)::int from public.agent_commissions where paystack_reference = 'demoted'`), 0);

    await referredUser();
    await db.exec(`update public.profiles set plan = 'pro', plan_expires_at = now() + interval '5 days' where id = '${USER_ID}'`);
    await fulfill({ reference: 'review_ref', selection: 'daily', amount: 50000 });
    assert.equal(await scalar(`select count(*)::int from public.agent_commissions`), 0);
  });

  await t.test('a commission failure never rolls back the payment credit', async () => {
    await referredUser();
    await db.exec(`alter table public.agent_commissions add constraint force_commission_failure check (false)`);
    try {
      const result = await fulfill({ reference: 'commission_breaks' });
      assert.equal(result.credited, true);
      assert.equal(await scalar(`select plan from public.profiles where id = '${USER_ID}'`), 'pro');
    } finally {
      await db.exec(`alter table public.agent_commissions drop constraint force_commission_failure`);
    }
  });
});

test('admin restore extends and never shortens (B4)', async (t) => {
  await t.test('restoring a Day Pass on top of active annual Pro keeps Pro and adds 24h', async () => {
    await resetData();
    const annualExpiry = new Date(Date.now() + 200 * DAY);
    await insertProfile({ plan: 'pro', expiresAt: annualExpiry.toISOString() });
    await db.query(`insert into public.subscriptions(user_id, plan, billing, status, paystack_reference,
      current_period_start, current_period_end, currency, price)
      values ($1, 'pro', 'annually', 'active', 'real_annual', now() - interval '165 days', $2, 'NGN', 29999)`,
    [USER_ID, annualExpiry.toISOString()]);

    const result = await restore(USER_ID, 'daily');

    assert.equal(result.plan, 'pro');
    assert.equal(result.billing, 'annually');
    const profile = await profileRow();
    assert.equal(profile.plan, 'pro');
    assert.equal(profile.plan_expires_at.getTime(), annualExpiry.getTime() + DAY);
    assert.equal(await scalar(`select paystack_reference from public.subscriptions`), 'real_annual');
    assert.equal((await scalar(`select current_period_end from public.subscriptions`)).getTime(), annualExpiry.getTime() + DAY);
  });

  await t.test('restoring onto an expired or free profile starts from now', async () => {
    await resetData();
    await insertProfile({ plan: 'pro', expiresAt: new Date(Date.now() - 3 * DAY).toISOString() });
    const result = await restore(USER_ID, 'pro');
    const days = daysFromNow(new Date(result.expires_at).getTime());
    assert.ok(days >= 27 && days <= 32, `got ${days}`);
    assert.equal(await scalar(`select count(*)::int from public.subscriptions`), 1);
    assert.match(await scalar(`select paystack_reference from public.subscriptions`), /^admin-restore-/);
  });

  await t.test('rejects admins, unknown users and non-service roles', async () => {
    await resetData();
    await insertProfile({ role: 'admin', plan: 'admin' });
    await assert.rejects(restore(USER_ID, 'pro'), /Cannot restore subscription for an admin/);
    await assert.rejects(restore(UNKNOWN_USER_ID, 'pro'), /User not found/);
    await assert.rejects(restore(USER_ID, 'pro', 'authenticated'), /permission denied for function/);
  });
});

test.after(async () => {
  await db.close();
});
