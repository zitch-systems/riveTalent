import { describe, expect, it, vi } from 'vitest';
import { makeSupabaseMock, type QueryContext } from '@/lib/test/supabase-mock';

vi.mock('@/lib/log', () => ({ logWarn: () => {} }));
const { showCleanJobs, sortSavedJobs } = await import('./unflag');

const row = (n: number, more: object = {}) => ({ apply_url: `https://acme.test/${n}`, description: 'Real work.', flagged: false, ...more });
async function run(rows: any[], board?: string, hidden: number[] = []) {
  const queries: QueryContext[] = [];
  const db = makeSupabaseMock(ctx => { queries.push(ctx); return { data: hidden.map(n => ({ apply_url: `https://acme.test/${n}` })), error: null }; });
  await showCleanJobs(db as any, rows, board);
  const updates = queries.filter(q => q.steps.includes('update'));
  return { queries, updates, urls: updates.flatMap(q => q.args[q.steps.indexOf('in')][1] as string[]) };
}

describe('showing jobs an older rule hid', () => {
  it('shows only jobs that were screened with their text and found clean', async () => {
    const { updates, urls } = await run([row(1), row(2, { flagged: true, flagged_reason: 'too_good_pay' }), row(3, { description: '' })]);
    expect(urls).toEqual(['https://acme.test/1']);
    expect(updates[0].payload).toEqual({ flagged: false, flagged_reason: null });
    expect(updates[0].eq).toEqual({ flagged: true });
    // Never a job an admin removed.
    expect(updates[0].args[updates[0].steps.indexOf('not')]).toEqual(['flagged_reason', 'like', 'admin_removed%']);
  });

  it('asks once per board and writes nothing when nothing is hidden', async () => {
    const { queries, updates } = await run(Array.from({ length: 300 }, (_, i) => row(i)), 'https://acme.test/board');
    expect(queries).toHaveLength(1);
    expect(updates).toHaveLength(0);
  });

  it('changes only the hidden jobs of a board', async () => {
    const { urls } = await run([row(1), row(2), row(3, { flagged: true })], 'https://acme.test/board', [2, 3]);
    expect(urls).toEqual(['https://acme.test/2']);
  });
});

describe('sorting jobs an older rule left in "other"', () => {
  it('writes one category or type per group, and only to jobs that have none yet', async () => {
    const queries: QueryContext[] = [];
    const db = makeSupabaseMock(ctx => { queries.push(ctx); return { error: null }; });
    await sortSavedJobs(db as any, [
      row(1, { category: 'data', type: 'full-time' }), row(2, { category: 'data', type: 'internship' }),
      row(3, { category: 'other', type: 'full-time' }), row(4, { category: 'sales', type: 'full-time' }),
    ]);
    const url = (n: number) => `https://acme.test/${n}`;
    expect(queries.map(q => q.args)).toEqual([
      [[{ category: 'data' }], ['apply_url', [url(1), url(2)]], ['category', ['other']]],
      [[{ category: 'sales' }], ['apply_url', [url(4)]], ['category', ['other']]],
      [[{ type: 'internship' }], ['apply_url', [url(2)]], ['type', ['full-time', 'entry']]],
    ]);
  });
});
