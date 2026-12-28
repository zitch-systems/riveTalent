import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// A loading.tsx covers its whole folder. On pages built ahead of time React
// paints it first and swaps the finished page in at least 300 ms later, so
// loading screens may only sit in folders that hold nothing but pages built
// on request (or shells that wait for the session).
const ALLOWED = [
  'app/admin/loading.tsx',
  'app/companies/loading.tsx',
  'app/jobs/(list)/loading.tsx',
  'app/jobs/[id]/loading.tsx',
  'app/security/loading.tsx',
];

describe('loading screens', () => {
  const found = readdirSync('app', { recursive: true })
    .map(f => `app/${String(f).replaceAll('\\', '/')}`)
    .filter(f => /(^|\/)loading\.(tsx|jsx|ts|js)$/.test(f))
    .sort();

  it('never cover the landing page or other pages built ahead', () => {
    expect(found.filter(f => !ALLOWED.includes(f))).toEqual([]);
  });

  it('answer at once on the pages that are built on request', () => {
    expect(ALLOWED.filter(f => !found.includes(f))).toEqual([]);
  });
});
