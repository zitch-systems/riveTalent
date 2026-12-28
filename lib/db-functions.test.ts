import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { DB_FUNCTIONS, missingDbFunctions } from './db-functions';

const read = (dir: string, wanted: RegExp) =>
  readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter(path => wanted.test(path) && !/\.test\.|node_modules/.test(path))
    .map(path => readFileSync(join(dir, path), 'utf8')).join('\n');

const code = ['app', 'lib', 'supabase/functions', 'mobile/src'].map(dir => read(dir, /\.tsx?$/)).join('\n');
const sql = read('supabase', /\.sql$/);

it('lists every function the code calls', () => {
  const called = new Set([...code.matchAll(/\.rpc\(\s*'(\w+)'/g)].map(match => match[1]));
  // The job search picks its function by name from a small table.
  for (const [, name] of code.matchAll(/(?:fts|trgm)(?:Count)?: '(\w+)'/g)) called.add(name);
  expect([...called].sort()).toEqual(Object.keys(DB_FUNCTIONS).sort());
});

it.each(Object.keys(DB_FUNCTIONS))('%s is created by a file in supabase/', name => {
  const created = new RegExp(`create (?:or replace )?function (?:public\\.)?${name}\\s*\\(`, 'i');
  expect(created.test(sql)).toBe(true);
});

afterEach(() => { vi.unstubAllGlobals(); });

it('finds the ones the database does not have', async () => {
  const paths = Object.fromEntries(Object.keys(DB_FUNCTIONS).filter(name => name !== 'dedupe_jobs').map(name => [`/rpc/${name}`, {}]));
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ paths })));
  expect(await missingDbFunctions()).toEqual(['dedupe_jobs']);
  vi.stubGlobal('fetch', vi.fn(async () => new Response('no', { status: 401 })));
  await expect(missingDbFunctions()).rejects.toThrow('401');
});
