#!/usr/bin/env node
// Rehearses supabase/migrations/20261228213000_job_hiring_countries.sql and
// 20261229140000_jobs_hiring_backlog_title.sql on a
// throwaway Postgres (PGlite), on top of the discovery trigger it extends.

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const read = name => readFile(new URL(`../supabase/migrations/${name}`, import.meta.url), 'utf8');
const discovery = await read('20260925082127_job_discovery_metadata.sql');
const hiring = await read('20261228213000_job_hiring_countries.sql');
const backlogTitle = await read('20261229140000_jobs_hiring_backlog_title.sql');

const db = new PGlite();
await db.exec(`
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin;
  create table public.jobs (
    id uuid primary key default gen_random_uuid(),
    title text not null default 'Job',
    description text not null default '',
    location text,
    remote boolean default false,
    category text,
    source text not null default 'api',
    source_url text,
    apply_url text unique,
    salary_min integer, salary_max integer, currency text, logo text,
    flagged boolean default false,
    flagged_reason text,
    is_active boolean default true,
    is_new boolean default true,
    expires_at timestamptz,
    posted_at timestamptz default now(),
    last_seen_at timestamptz
  );
  grant select, update on public.jobs to service_role;
  create table public.ats_board_checks (source_url text primary key, checked_at timestamptz, next_check_at timestamptz);
  create table public.ats_board_backoff (source_url text primary key, retry_after timestamptz, last_error text);
  grant select on public.ats_board_checks, public.ats_board_backoff to service_role;
`);
await db.exec(discovery);
await db.exec(hiring);
// The first file must run twice without error too, before the second replaces its batch function.
await db.exec(hiring);
await db.exec(backlogTitle);

const asService = async fn => {
  await db.exec('set role service_role');
  try { return await fn(); } finally { await db.exec('reset role'); }
};
const job = async (apply_url, fields = {}) => {
  const cols = ['apply_url', ...Object.keys(fields)];
  const vals = [apply_url, ...Object.values(fields)];
  const { rows } = await db.query(
    `insert into public.jobs(${cols.join(',')}) values (${cols.map((_, i) => `$${i + 1}`).join(',')}) returning id`, vals);
  return rows[0].id;
};
const row = async id => (await db.query('select * from public.jobs where id=$1', [id])).rows[0];

test('runs twice without error', async () => {
  await db.exec(backlogTitle);
});

test('lists unchecked live jobs newest first, with a hint about visa or relocation words', async () => {
  const older = await job('a', { location: 'Remote, US', remote: true, posted_at: '2026-12-01', description: 'Great team.' });
  const newer = await job('b', { location: 'Remote', remote: true, posted_at: '2026-12-20', description: 'Visa sponsorship for eligible candidates.' });
  await job('c', { location: 'Remote', is_active: false });
  const { rows } = await asService(() => db.query('select * from public.jobs_hiring_backlog(10)'));
  assert.deepEqual(rows.map(r => r.id), [newer, older]);
  assert.equal(rows[0].mentions_support, true);
  assert.equal(rows[1].mentions_support, false);
  assert.equal(rows[0].workplace_type, 'remote');
});

test('sends the title, so the check can read a place the title names', async () => {
  const id = await job('title-1', { title: 'Marketing Manager (remote US)', location: 'Anywhere', remote: true, posted_at: '2030-01-01' });
  const { rows } = await asService(() => db.query('select * from public.jobs_hiring_backlog(1)'));
  assert.deepEqual(rows.map(r => [r.id, r.title, r.location]), [[id, 'Marketing Manager (remote US)', 'Anywhere']]);
  await db.query('update public.jobs set is_active = false where id = $1', [id]);
});

test('writes the answers, and skips a job whose location changed after it was read', async () => {
  const id = await job('d', { location: 'Europe', remote: true });
  const moved = await job('e', { location: 'Worldwide', remote: true });
  const { rows } = await asService(() => db.query('select public.apply_job_hiring($1::jsonb) as n', [JSON.stringify([
    { id, location: 'Europe', scope: 'listed', countries: ['DE', 'FR'], label: 'Europe', ai_needed: false },
    { id: moved, location: 'Anywhere', scope: 'worldwide', countries: [], label: 'Worldwide', ai_needed: false },
  ])]));
  assert.equal(rows[0].n, 1);
  const saved = await row(id);
  assert.equal(saved.hiring_scope, 'listed');
  assert.deepEqual(saved.hiring_countries, ['DE', 'FR']);
  assert.equal(saved.hiring_label, 'Europe');
  assert.equal(saved.hiring_method, 'rules');
  assert.ok(saved.hiring_checked_at);
  assert.equal((await row(moved)).hiring_scope, null);

  await assert.rejects(asService(() => db.query('select public.apply_job_hiring($1::jsonb)', [JSON.stringify(
    Array.from({ length: 1001 }, () => ({ id, location: 'Europe', scope: 'listed', countries: [], label: null })))])), /at most 1000/);
  await assert.rejects(db.query(`update public.jobs set hiring_scope='maybe' where id=$1`, [id]), /jobs_hiring_scope_check/);
});

test('forgets the answers only when the location or text really changes', async () => {
  const id = await job('f', { location: 'Germany', description: 'Build things.' });
  await asService(() => db.query('select public.apply_job_hiring($1::jsonb)', [JSON.stringify([
    { id, location: 'Germany', scope: 'listed', countries: ['DE'], label: 'Germany', ai_needed: false }])]));

  // A refresh that writes the same values keeps the answer.
  await db.query(`update public.jobs set location='Germany', description='Build things.' where id=$1`, [id]);
  assert.equal((await row(id)).hiring_scope, 'listed');

  await db.query(`update public.jobs set location='Berlin or Remote, EU' where id=$1`, [id]);
  const reset = await row(id);
  assert.equal(reset.hiring_scope, null);
  assert.equal(reset.hiring_countries, null);
  assert.equal(reset.hiring_checked_at, null);
});

test('the AI check fills an unknown place, adds offers, and survives refreshes of the same text', async () => {
  const text = 'We sponsor visas for eligible candidates and pay for your move.';
  const id = await job('g', { location: 'Remote', remote: true, description: text });
  const known = await job('h', { location: 'Remote, US', remote: true, description: 'US only.' });
  await asService(() => db.query('select public.apply_job_hiring($1::jsonb)', [JSON.stringify([
    { id, location: 'Remote', scope: 'unknown', countries: [], label: null, ai_needed: true },
    { id: known, location: 'Remote, US', scope: 'listed', countries: ['US'], label: 'United States', ai_needed: true },
  ])]));
  assert.equal((await row(id)).visa_sponsorship, false, 'the strict pattern ignores "eligible"');

  const queue = (await asService(() => db.query('select * from public.jobs_ai_queue(10)'))).rows;
  assert.deepEqual(new Set(queue.map(r => r.id)), new Set([id, known]));
  const md5 = Object.fromEntries(queue.map(r => [r.id, r.desc_md5]));

  const { rows } = await asService(() => db.query('select public.apply_job_ai_checks($1::jsonb) as n', [JSON.stringify([
    { id, desc_md5: md5[id], scope: 'worldwide', countries: [], label: 'Worldwide', relocation: true, visa: true },
    { id: known, desc_md5: md5[known], scope: 'worldwide', countries: [], label: 'Worldwide', relocation: false, visa: false },
  ])]));
  assert.equal(rows[0].n, 2);
  const filled = await row(id);
  assert.equal(filled.hiring_scope, 'worldwide');
  assert.equal(filled.hiring_method, 'ai');
  assert.equal(filled.visa_sponsorship, true);
  assert.equal(filled.relocation_supported, true);
  assert.equal((await row(known)).hiring_scope, 'listed', 'the AI never overrides a place the location gave');
  assert.equal((await asService(() => db.query('select * from public.jobs_ai_queue(10)'))).rows.length, 0);

  // An ATS refresh that rewrites the same text keeps the offers.
  await db.query('update public.jobs set description=$2 where id=$1', [id, text]);
  assert.equal((await row(id)).visa_sponsorship, true);

  // New text: the AI answers are forgotten and the strict pattern decides again.
  await db.query(`update public.jobs set description='No visa sponsorship.' where id=$1`, [id]);
  const changed = await row(id);
  assert.equal(changed.visa_sponsorship, false);
  assert.equal(changed.ai_visa, null);
  assert.equal(changed.hiring_scope, null);
});

test('skips an AI answer for text that changed while it was being read', async () => {
  const id = await job('i', { location: 'Remote', remote: true, description: 'Old text.' });
  await asService(() => db.query('select public.apply_job_hiring($1::jsonb)', [JSON.stringify([
    { id, location: 'Remote', scope: 'unknown', countries: [], label: null, ai_needed: true }])]));
  const { rows } = await asService(() => db.query('select public.apply_job_ai_checks($1::jsonb) as n', [JSON.stringify([
    { id, desc_md5: 'not-the-current-text', scope: 'worldwide', countries: [], label: 'Worldwide', relocation: true, visa: true }])]));
  assert.equal(rows[0].n, 0);
  assert.equal((await row(id)).ai_checked_at, null);
});

test('an AI "yes" counts only for an ad whose own text talks about it', async () => {
  const id = await job('i2', { location: 'Remote', remote: true, description: 'Great culture and a remote team.' });
  await asService(() => db.query('select public.apply_job_hiring($1::jsonb)', [JSON.stringify([
    { id, location: 'Remote', scope: 'unknown', countries: [], label: null, ai_needed: true }])]));
  const [{ desc_md5 }] = (await asService(() => db.query('select * from public.jobs_ai_queue(10) where id=$1', [id]))).rows;
  await asService(() => db.query('select public.apply_job_ai_checks($1::jsonb)', [JSON.stringify([
    { id, desc_md5, scope: 'worldwide', countries: [], label: 'Worldwide', relocation: true, visa: true }])]));
  const r = await row(id);
  assert.equal(r.visa_sponsorship, false);
  assert.equal(r.relocation_supported, false);
  assert.equal(r.hiring_scope, 'worldwide', 'the place answer is still kept');
});

test('skips an AI answer for a job that is no longer waiting for one', async () => {
  const id = await job('i3', { location: 'Remote', remote: true, description: 'We sponsor visas.' });
  await asService(() => db.query('select public.apply_job_hiring($1::jsonb)', [JSON.stringify([
    { id, location: 'Remote', scope: 'unknown', countries: [], label: null, ai_needed: true }])]));
  const [{ desc_md5 }] = (await asService(() => db.query('select * from public.jobs_ai_queue(10) where id=$1', [id]))).rows;
  await db.query(`update public.jobs set location='Remote, US' where id=$1`, [id]);
  const { rows } = await asService(() => db.query('select public.apply_job_ai_checks($1::jsonb) as n', [JSON.stringify([
    { id, desc_md5, scope: 'worldwide', countries: [], label: 'Worldwide', relocation: false, visa: true }])]));
  assert.equal(rows[0].n, 0);
  assert.equal((await row(id)).ai_checked_at, null, 'it goes back to the rules first');
});

test('the open-to filter keeps worldwide jobs and jobs that name the country', async () => {
  await db.exec(`delete from public.jobs`);
  const ids = {
    anywhere: await job('w', { location: 'Worldwide', remote: true }),
    africa: await job('x', { location: 'Africa', remote: true }),
    us: await job('y', { location: 'US', remote: true }),
    unknown: await job('z', { location: 'Remote', remote: true }),
  };
  await asService(() => db.query('select public.apply_job_hiring($1::jsonb)', [JSON.stringify([
    { id: ids.anywhere, location: 'Worldwide', scope: 'worldwide', countries: [], label: 'Worldwide' },
    { id: ids.africa, location: 'Africa', scope: 'listed', countries: ['NG', 'KE', 'GH'], label: 'Africa' },
    { id: ids.us, location: 'US', scope: 'listed', countries: ['US'], label: 'United States' },
    { id: ids.unknown, location: 'Remote', scope: 'unknown', countries: [], label: null },
  ])]));
  const { rows } = await db.query(
    `select apply_url from public.jobs where is_active and (hiring_scope = 'worldwide' or hiring_countries @> array['NG']) order by 1`);
  assert.deepEqual(rows.map(r => r.apply_url), ['w', 'x']);
});

test('counts the hiring index from live jobs only', async () => {
  await job('expired', { location: 'Worldwide', remote: true, expires_at: '2020-01-01' });
  await job('flagged', { location: 'Worldwide', remote: true, flagged: true });
  const move = await job('move', { location: 'Berlin', description: 'Relocation package provided.' });
  await asService(() => db.query('select public.apply_job_hiring($1::jsonb)', [JSON.stringify([
    { id: move, location: 'Berlin', scope: 'listed', countries: ['DE'], label: 'Germany' }])]));
  const { rows } = await asService(() => db.query('select public.hiring_index_stats() as s'));
  const s = rows[0].s;
  assert.equal(s.open_jobs, 5);
  assert.equal(s.remote.total, 4);
  assert.equal(s.remote.worldwide, 1);
  assert.equal(s.remote.open_to_africa, 2);
  assert.equal(s.remote.open_to_nigeria, 2);
  assert.equal(s.remote.us_only, 1);
  assert.equal(s.remote.not_stated, 1);
  assert.equal(s.relocation.relocation, 1);
  assert.deepEqual(s.move_to, [{ country: 'DE', jobs: 1 }]);
  assert.equal(s.workplace.remote, 4);
});

test('only the service role can call the new functions', async () => {
  await db.exec('set role anon');
  try {
    await assert.rejects(db.query('select * from public.jobs_hiring_backlog(1)'), /permission denied/);
    await assert.rejects(db.query(`select public.apply_job_hiring('[]'::jsonb)`), /permission denied/);
    await assert.rejects(db.query('select public.hiring_index_stats()'), /permission denied/);
    await assert.rejects(db.query('select * from public.discovered_ats_boards(1)'), /permission denied/);
    await assert.rejects(db.query('select * from public.hiring_index_snapshots'), /permission denied/);
  } finally {
    await db.exec('reset role');
  }
});

test('finds career boards our aggregator jobs link to that the refresh has never read', async () => {
  await db.exec(`delete from public.jobs`);
  const add = (url, source = 'jobspy', extra = {}) => job(url, { source, ...extra });
  await add('https://boards.greenhouse.io/gitlab/jobs/1');
  await add('https://job-boards.greenhouse.io/gitlab/jobs/2');
  await add('https://boards.greenhouse.io/embed/job_app?for=grafanalabs&token=9');
  await add('https://jobs.lever.co/Kobie/1b2c');
  await add('https://jobs.ashbyhq.com/Deepgram/5f6a');
  await add('https://jobs.ashbyhq.com/deaa6ad2-d184-436b-b69e-17f761da1d94');
  await add('https://jobs.ashbyhq.com/oldco/1');
  await add('https://jobs.lever.co/known/2');
  await add('https://jobs.lever.co/checked/3');
  await add('https://jobs.lever.co/gone/4');
  await add('https://jobs.lever.co/closed/5', 'jobspy', { is_active: false });
  await add('https://example.com/careers/lever.co');
  await add('https://jobs.lever.co/known/9', 'api', { source_url: 'https://api.lever.co/v0/postings/known?mode=json' });
  await db.exec(`insert into public.ats_board_checks values ('https://api.lever.co/v0/postings/checked?mode=json', now(), now())`);
  await db.exec(`insert into public.ats_board_backoff values ('https://api.lever.co/v0/postings/gone?mode=json', now(), '404')`);

  const { rows } = await asService(() => db.query('select * from public.discovered_ats_boards(20)'));
  assert.deepEqual(rows.map(r => [r.source_url, Number(r.linked_jobs)]), [
    ['https://boards-api.greenhouse.io/v1/boards/gitlab/jobs?content=true', 2],
    ['https://api.ashbyhq.com/posting-api/job-board/Deepgram?includeCompensation=true', 1],
    ['https://api.ashbyhq.com/posting-api/job-board/oldco?includeCompensation=true', 1],
    ['https://api.lever.co/v0/postings/kobie?mode=json', 1],
    ['https://boards-api.greenhouse.io/v1/boards/grafanalabs/jobs?content=true', 1],
  ]);
  const limited = await asService(() => db.query('select * from public.discovered_ats_boards(2)'));
  assert.equal(limited.rows.length, 2);
});
