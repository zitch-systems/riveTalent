#!/usr/bin/env node
// migration_v85: callers who can't see the employer must not be able to find
// a job by searching for the employer (audit 2026-12-11, W2).
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';

const read = (name) => readFile(new URL(`../supabase/${name}`, import.meta.url), 'utf8');

const db = new PGlite({ extensions: { pg_trgm } });
await db.exec(`
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin;
  create table public.jobs (
    id           uuid primary key default gen_random_uuid(),
    title        text not null,
    company      text,
    skills       text[],
    location     text,
    type         text,
    level        text,
    description  text,
    requirements text[],
    benefits     text[],
    category     text,
    remote       boolean default true,
    timezone     text,
    salary_min   numeric,
    salary_max   numeric,
    is_active    boolean default true,
    flagged      boolean default false,
    featured     boolean default false,
    expires_at   timestamptz,
    posted_at    timestamptz default now()
  );
  grant select, insert, update on public.jobs to authenticated, service_role;
`);
await db.exec(await read('migration_v17.sql'));
await db.exec(await read('migration_v18.sql'));

// A row that exists BEFORE v85, so the backfill path is exercised.
await db.query(
  `insert into public.jobs (title, company, skills, description, requirements, benefits)
   values ($1, $2, $3, $4, $5, $6)`,
  [
    'Acme Backend Engineer', 'Acme Inc.', ['go', 'postgres'],
    'At Acme we build rockets. Join Acme, Inc. today.',
    ['3 years at a company like ACME'], ['Acme stock options'],
  ],
);
await db.exec(await read('migration_v85_search_without_company.sql'));

// Inserted AFTER v85, so the trigger path is exercised.
await db.query(
  `insert into public.jobs (title, company, description) values ($1, $2, $3)`,
  ['Designer', 'Globex', 'Globex is hiring a product designer for rockets.'],
);

async function asRole(role, sql, params = []) {
  await db.exec(`set role ${role}`);
  try { return await db.query(sql, params); }
  finally { await db.exec('reset role'); }
}
const titles = async (fn, q) =>
  (await asRole('service_role', `select title from public.${fn}($1) order by title`, [q])).rows.map(r => r.title);
const count = async (fn, q) =>
  Number((await asRole('service_role', `select public.${fn}($1) n`, [q])).rows[0].n);

test('the original search still matches on the employer (the W2 leak)', async () => {
  assert.deepEqual(await titles('search_jobs', 'globex'), ['Designer']);
  assert.deepEqual(await titles('search_jobs', 'acme'), ['Acme Backend Engineer']);
});

test('public FTS never matches the employer — column or in-text mention', async () => {
  assert.deepEqual(await titles('search_jobs_public', 'globex'), []);
  assert.equal(await count('search_jobs_public_count', 'globex'), 0);
  assert.deepEqual(await titles('search_jobs_public', 'acme'), []);
  assert.equal(await count('search_jobs_public_count', 'acme'), 0);
});

test('public FTS still finds jobs by everything else', async () => {
  assert.deepEqual(await titles('search_jobs_public', 'rockets'), ['Acme Backend Engineer', 'Designer']);
  assert.equal(await count('search_jobs_public_count', 'rockets'), 2);
  assert.deepEqual(await titles('search_jobs_public', 'backend engineer'), ['Acme Backend Engineer']);
  assert.deepEqual(await titles('search_jobs_public', 'postgres'), ['Acme Backend Engineer']);
  assert.deepEqual(await titles('search_jobs_public', 'stock options'), ['Acme Backend Engineer']);
});

test('public trigram fallback ignores company and employer mentions in the title', async () => {
  assert.deepEqual(await titles('search_jobs_trgm', 'globexx'), ['Designer']);
  assert.deepEqual(await titles('search_jobs_trgm_public', 'globexx'), []);
  assert.equal(await count('search_jobs_trgm_public_count', 'globexx'), 0);
  assert.deepEqual(await titles('search_jobs_trgm', 'acmee'), ['Acme Backend Engineer']);
  assert.deepEqual(await titles('search_jobs_trgm_public', 'acmee'), []);
  assert.deepEqual(await titles('search_jobs_trgm_public', 'backendd'), ['Acme Backend Engineer']);
  assert.equal(await count('search_jobs_trgm_public_count', 'backendd'), 1);
});

test('the trigger keeps the public vector current when the employer changes', async () => {
  await asRole('authenticated', `update public.jobs set company = 'Initech' where title = 'Designer'`);
  assert.deepEqual(await titles('search_jobs_public', 'initech'), []);
  // The old name is now ordinary description text and is searchable again.
  assert.deepEqual(await titles('search_jobs_public', 'globex'), ['Designer']);
});

test('short employer names are left alone, like scrubCompanyMentions', async () => {
  const r = await db.query(`select public.jobs_scrub_company('Go is great at GO', 'GO') t`);
  assert.equal(r.rows[0].t, 'Go is great at GO');
  const s = await db.query(`select public.jobs_scrub_company('Acmeified by Acme (c) a.b', 'a.b') t`);
  assert.equal(s.rows[0].t, 'Acmeified by Acme (c)  ');
});

test('browser roles cannot call the public search RPCs', async () => {
  for (const role of ['anon', 'authenticated']) {
    for (const fn of ['search_jobs_public', 'search_jobs_public_count', 'search_jobs_trgm_public', 'search_jobs_trgm_public_count']) {
      await assert.rejects(asRole(role, `select public.${fn}('rockets')`), /permission denied/i, `${role} ${fn}`);
    }
  }
});

test('migration is idempotent', async () => {
  await db.exec(await read('migration_v85_search_without_company.sql'));
  assert.deepEqual(await titles('search_jobs_public', 'rockets'), ['Acme Backend Engineer', 'Designer']);
});
