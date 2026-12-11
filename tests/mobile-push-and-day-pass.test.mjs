#!/usr/bin/env node
// Migrations v81 (job_apply_channel: cancelled-but-unexpired Day Pass),
// v82 (claim_push_token) and v83 (avatars bucket limits), run in PGlite.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const read = (name) => readFile(new URL(`../supabase/${name}`, import.meta.url), 'utf8');
const migration75 = await read('migration_v75_job_apply_channel_entitlement.sql');
const migration81 = await read('migration_v81_job_apply_channel_cancelled_day_pass.sql');
const migration82 = await read('migration_v82_claim_push_token.sql');
const migration83 = await read('migration_v83_avatars_bucket_limits.sql');

const DAY = '11111111-1111-4111-8111-111111111111';
const A = '22222222-2222-4222-8222-222222222222';
const B = '33333333-3333-4333-8333-333333333333';
const JOB = '44444444-4444-4444-8444-444444444444';
const TOKEN = 'ExponentPushToken[shared-phone]';

const db = new PGlite();
await db.exec(`
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  grant usage on schema auth to authenticated, anon;
  grant execute on function auth.uid() to authenticated, anon;

  create table public.profiles (
    id uuid primary key, plan text not null default 'free', role text not null default 'user',
    plan_expires_at timestamptz, suspended boolean not null default false
  );
  create table public.jobs (
    id uuid primary key, apply_url text, apply_email text,
    is_active boolean not null default true, flagged boolean default false, expires_at timestamptz
  );
  create table public.applications (user_id uuid, job_id uuid, applied_at timestamptz default now());
  create table public.subscriptions (
    user_id uuid not null, billing text, status text,
    current_period_start timestamptz, current_period_end timestamptz
  );
  create table public.device_push_tokens (
    id uuid default gen_random_uuid() primary key,
    user_id uuid references public.profiles(id) on delete cascade not null,
    token text not null unique,
    platform text not null default 'ios' check (platform in ('ios', 'android', 'web')),
    created_at timestamptz default now(), updated_at timestamptz default now()
  );
  alter table public.device_push_tokens enable row level security;
  create policy "Users manage own push tokens" on public.device_push_tokens for all
    using (auth.uid() = user_id) with check (auth.uid() = user_id);
  grant select, insert, update, delete on public.device_push_tokens to authenticated;

  create schema storage;
  create table storage.buckets (
    id text primary key, name text not null, public boolean default false,
    file_size_limit bigint, allowed_mime_types text[]
  );
  insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true), ('cvs', 'cvs', false);

  insert into public.profiles (id, plan, plan_expires_at) values
    ('${DAY}', 'daily', now() + interval '12 hours'), ('${A}', 'free', null), ('${B}', 'free', null);
  insert into public.jobs (id, apply_url) values ('${JOB}', 'https://example.test/apply');
`);

async function as(uid, sql, params = []) {
  await db.exec(`select set_config('request.jwt.claim.sub','${uid}',false); set role authenticated;`);
  try { return await db.query(sql, params); } finally { await db.exec('reset role'); }
}
const channel = (uid) => as(uid, 'select apply_url from public.job_apply_channel($1)', [JOB]);
async function setDayPass(status, end) {
  await db.exec(`delete from public.subscriptions where user_id = '${DAY}'`);
  await db.query(
    `insert into public.subscriptions values ($1, 'daily', $2, now() - interval '12 hours', ${end})`,
    [DAY, status],
  );
}

test('v75 baseline: a cancelled, unexpired Day Pass loses the apply channel (the bug)', async () => {
  await db.exec(migration75);
  await setDayPass('cancelled', "now() + interval '12 hours'");
  assert.equal((await channel(DAY)).rows.length, 0);
});

test('v81: a cancelled but unexpired Day Pass keeps the apply channel', async () => {
  await db.exec(migration81);
  await setDayPass('cancelled', "now() + interval '12 hours'");
  assert.deepEqual((await channel(DAY)).rows, [{ apply_url: 'https://example.test/apply' }]);
  await setDayPass('active', "now() + interval '12 hours'");
  assert.equal((await channel(DAY)).rows.length, 1);
});

test('v81: the period end is still enforced, and other statuses still get nothing', async () => {
  await setDayPass('cancelled', "now() - interval '1 minute'");
  assert.equal((await channel(DAY)).rows.length, 0);
  await setDayPass('past_due', "now() + interval '12 hours'");
  assert.equal((await channel(DAY)).rows.length, 0);
});

test('v81: keeps security definer, empty search_path and the v75 grants', async () => {
  const { rows } = await db.query(`
    select p.prosecdef, p.proconfig,
      has_function_privilege('authenticated', p.oid, 'execute') as auth_exec,
      has_function_privilege('anon', p.oid, 'execute') as anon_exec
    from pg_proc p where p.proname = 'job_apply_channel'`);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].prosecdef, true);
  assert.deepEqual(rows[0].proconfig, ['search_path=""']);
  assert.equal(rows[0].auth_exec, true);
  assert.equal(rows[0].anon_exec, false);
});

test('before v82: a second account on a shared device cannot take over the token (the bug)', async () => {
  await as(A, `insert into public.device_push_tokens (user_id, token, platform) values ($1, $2, 'ios')`, [A, TOKEN]);
  await assert.rejects(
    as(B, `insert into public.device_push_tokens (user_id, token, platform) values ($1, $2, 'ios')
           on conflict (token) do update set user_id = excluded.user_id`, [B, TOKEN]),
    /row-level security/i,
  );
});

test('v82: claim_push_token reassigns the device token to the signed-in user', async () => {
  await db.exec(migration82);
  await as(B, 'select public.claim_push_token($1, $2)', [TOKEN, 'android']);
  const { rows } = await db.query('select user_id, platform from public.device_push_tokens where token = $1', [TOKEN]);
  assert.deepEqual(rows, [{ user_id: B, platform: 'android' }]);
  // ...and B can now delete it under the normal RLS policy (sign-out / alerts off).
  await as(B, 'delete from public.device_push_tokens where token = $1', [TOKEN]);
  assert.equal((await db.query('select 1 from public.device_push_tokens')).rows.length, 0);
});

test('v82: inserts a new token, only for the caller, and validates input', async () => {
  await as(A, 'select public.claim_push_token($1, $2)', ['ExponentPushToken[new]', 'ios']);
  const { rows } = await db.query('select user_id from public.device_push_tokens where token = $1', ['ExponentPushToken[new]']);
  assert.deepEqual(rows, [{ user_id: A }]);
  await assert.rejects(as(A, 'select public.claim_push_token($1, $2)', ['not-a-token', 'ios']), /invalid push token/);
  await assert.rejects(as(A, 'select public.claim_push_token($1, $2)', ['ExponentPushToken[x]', 'symbian']), /invalid platform/);
  await assert.rejects(as('', 'select public.claim_push_token($1, $2)', ['ExponentPushToken[x]', 'ios']), /not authenticated/);
});

test('v82: executable by authenticated only, security definer with empty search_path', async () => {
  const { rows } = await db.query(`
    select p.prosecdef, p.proconfig,
      has_function_privilege('authenticated', p.oid, 'execute') as auth_exec,
      has_function_privilege('anon', p.oid, 'execute') as anon_exec,
      has_function_privilege('public', p.oid, 'execute') as public_exec
    from pg_proc p where p.proname = 'claim_push_token'`);
  assert.deepEqual(rows[0], { prosecdef: true, proconfig: ['search_path=""'], auth_exec: true, anon_exec: false, public_exec: false });
});

test('v83: avatars bucket gets a 5 MB limit and image types; other buckets untouched; idempotent', async () => {
  await db.exec(migration83);
  await db.exec(migration83);
  const { rows } = await db.query('select id, file_size_limit, allowed_mime_types from storage.buckets order by id');
  assert.deepEqual(rows, [
    { id: 'avatars', file_size_limit: 5242880, allowed_mime_types: ['image/jpeg', 'image/png', 'image/webp'] },
    { id: 'cvs', file_size_limit: null, allowed_mime_types: null },
  ]);
});
