import { describe, it, expect, vi } from 'vitest';
import { parseATSApiUrl } from './ats-detect';
import { refreshStaleATSBoards } from './ats-refresh';

const { fetchATSDescription, fetchATSJobs } = vi.hoisted(() => ({ fetchATSDescription: vi.fn(), fetchATSJobs: vi.fn() }));
vi.mock('./ats-engine', () => ({ fetchATSDescription, fetchATSJobs }));

describe('parseATSApiUrl', () => {
  // Real source_url shapes observed in the jobs table — each must round-trip
  // back to the (platform, slug) that lib/ats-engine.ts rebuilds.
  const cases: Array<[string, string, string]> = [
    ['https://boards-api.greenhouse.io/v1/boards/stripe/jobs?content=true', 'greenhouse', 'stripe'],
    ['https://api.lever.co/v0/postings/gopuff?mode=json', 'lever', 'gopuff'],
    ['https://api.ashbyhq.com/posting-api/job-board/deliveroo?includeCompensation=true', 'ashby', 'deliveroo'],
    ['https://api.ashbyhq.com/posting-api/job-board/scale%20army%20careers?includeCompensation=true', 'ashby', 'scale%20army%20careers'],
    ['https://apply.workable.com/api/v3/accounts/acme/jobs', 'workable', 'acme'],
    ['https://api.smartrecruiters.com/v1/companies/AcmeInc/postings?limit=100', 'smartrecruiters', 'AcmeInc'],
    ['https://acme.recruitee.com/api/offers', 'recruitee', 'acme'],
    ['https://acme.jobs.personio.de/xml', 'personio', 'acme'],
    ['https://beryl.bamboohr.com/careers/list', 'bamboohr', 'beryl'],
    ['https://unito.breezy.hr/json', 'breezy', 'unito'],
  ];

  it.each(cases)('parses %s', (url, platform, slug) => {
    expect(parseATSApiUrl(url)).toEqual({ platform, slug });
  });

  it('returns null for empty / invalid input', () => {
    expect(parseATSApiUrl(null)).toBeNull();
    expect(parseATSApiUrl(undefined)).toBeNull();
    expect(parseATSApiUrl('')).toBeNull();
    expect(parseATSApiUrl('not a url')).toBeNull();
  });

  it('returns null for unrecognised hosts', () => {
    expect(parseATSApiUrl('https://example.com/v1/boards/foo/jobs')).toBeNull();
    expect(parseATSApiUrl('https://remotive.com/api/remote-jobs')).toBeNull();
  });

  it('rejects a slug with path-traversal / unsafe characters', () => {
    // A host we recognise but a slug we can't trust must be skipped, not fetched.
    expect(parseATSApiUrl('https://api.lever.co/v0/postings/..%2f..%2fetc?mode=json')).toBeNull();
    expect(parseATSApiUrl('https://api.ashbyhq.com/posting-api/job-board/scale%2Farmy')).toBeNull();
  });

  it('does not confuse the greenhouse public board host with the api host', () => {
    // boards.greenhouse.io (no -api) is the human board, not the JSON endpoint.
    expect(parseATSApiUrl('https://boards.greenhouse.io/stripe')).toBeNull();
  });
});

describe('refreshStaleATSBoards scheduling', () => {
  it('does not start a board without fetch and DB headroom', async () => {
    const rpc = vi.fn(async (name: string) => {
      if (name === 'acquire_cron_lock') return { data: true, error: null };
      if (name === 'stale_ats_boards') return { data: [{ source_url: 'https://api.lever.co/v0/postings/acme' }], error: null };
      return { data: true, error: null };
    });
    const result = await refreshStaleATSBoards({ rpc } as any, { budgetMs: 24_999 });
    expect(result.timedOut).toBe(true);
    expect(fetchATSJobs).not.toHaveBeenCalled();
    expect(rpc).toHaveBeenCalledWith('release_owned_cron_lock', expect.objectContaining({ p_lock_name: 'ats-refresh' }));
  });

  it('backs off transient failures for one day and still releases its owned lock', async () => {
    fetchATSJobs.mockResolvedValueOnce({ jobs: [], total: 0, platform: 'lever', slug: 'acme', error: 'Lever 503' });
    const upsert = vi.fn().mockResolvedValue({ error: null });
    const rpc = vi.fn(async (name: string) => {
      if (name === 'acquire_cron_lock') return { data: true, error: null };
      if (name === 'stale_ats_boards') return { data: [{ source_url: 'https://api.lever.co/v0/postings/acme' }], error: null };
      return { data: true, error: null };
    });
    const now = Date.now();
    const result = await refreshStaleATSBoards({ rpc, from: () => ({ upsert }) } as any, { budgetMs: 50_000 });
    expect(result.errors).toBe(1);
    const payload = upsert.mock.calls[0][0];
    const delay = Date.parse(payload.retry_after) - now;
    expect(delay).toBeGreaterThanOrEqual(86_399_000);
    expect(delay).toBeLessThanOrEqual(86_401_000);
    expect(rpc).toHaveBeenCalledWith('release_owned_cron_lock', expect.anything());
  });
});


// A stand-in for the client: `reads` answers a select per table, and every
// write is recorded as [table, kind, values, filters].
function fakeClient(board: string, reads: Record<string, unknown> = {}) {
  const writes: Array<[string, string, any, Record<string, unknown>]> = [];
  const rpc = vi.fn(async (name: string) => {
    if (name === 'acquire_cron_lock') return { data: true, error: null };
    if (name === 'stale_ats_boards') return { data: [{ source_url: board }], error: null };
    return { data: 0, error: null };
  });
  const from = (table: string) => {
    const filters: Record<string, unknown> = {};
    const answer = Promise.resolve({ data: reads[table] ?? null, error: null });
    const keep = (column: string, value: unknown) => { filters[column] = value; return query; };
    const query: any = { eq: keep, in: keep, not: (column: string, _: string, value: unknown) => keep(`not ${column}`, value),
      select: () => query, order: () => query, limit: () => query, maybeSingle: () => answer, then: answer.then.bind(answer) };
    const write = (kind: string) => (values?: unknown) => { writes.push([table, kind, values, filters]); return query; };
    return { select: () => query, upsert: write('upsert'), update: write('update'), delete: write('delete') };
  };
  return { client: { rpc, from } as any, rpc, writes };
}

describe('jobs that should or should not be on the site', () => {
  const board = 'https://boards-api.greenhouse.io/v1/boards/acme/jobs?content=true';

  it('shows a job an older scam rule hid when the current rules find it clean', async () => {
    const job = (n: number, description: string) => ({ title: 'Clerk', applyUrl: `https://acme.test/${n}`, description, salaryMin: 90_000 });
    fetchATSJobs.mockResolvedValueOnce({ jobs: [job(1, 'Keep the books.'), job(2, 'Message us on WhatsApp to start.'), job(3, 'Answer calls.')], total: 3, platform: 'greenhouse', slug: 'acme', complete: true });
    const { client, rpc, writes } = fakeClient(board, { jobs: [{ apply_url: 'https://acme.test/1' }, { apply_url: 'https://acme.test/2' }] });
    await refreshStaleATSBoards(client, { budgetMs: 50_000 });
    const unflag = writes.find(([table, kind]) => table === 'jobs' && kind === 'update');
    expect(unflag?.[2]).toEqual({ flagged: false, flagged_reason: null });
    expect(unflag?.[3]).toEqual({ apply_url: ['https://acme.test/1'], flagged: true, 'not flagged_reason': 'admin_removed%' });
    expect(rpc).toHaveBeenCalledWith('update_ats_metadata', expect.anything());
  });

  it('retires a board only when it is gone for the second week running', async () => {
    const gone = { jobs: [], total: 0, platform: 'greenhouse', slug: 'acme', error: 'Greenhouse 404: acme not found' };
    fetchATSJobs.mockResolvedValueOnce(gone);
    const first = fakeClient(board);
    await refreshStaleATSBoards(first.client, { budgetMs: 50_000 });
    expect(first.rpc).not.toHaveBeenCalledWith('retire_missing_ats_jobs', expect.anything());

    fetchATSJobs.mockResolvedValueOnce(gone);
    const second = fakeClient(board, { ats_board_backoff: { last_error: 'Greenhouse 404: acme not found' } });
    await refreshStaleATSBoards(second.client, { budgetMs: 50_000 });
    expect(second.rpc).toHaveBeenCalledWith('retire_missing_ats_jobs', { p_source_url: board, p_seen_urls: [] });
  });

  it('does not retire a board over a server error', async () => {
    fetchATSJobs.mockResolvedValueOnce({ jobs: [], total: 0, platform: 'greenhouse', slug: 'acme', error: 'Greenhouse 503: acme not found' });
    const { client, rpc } = fakeClient(board, { ats_board_backoff: { last_error: 'Greenhouse 404: acme not found' } });
    await refreshStaleATSBoards(client, { budgetMs: 50_000 });
    expect(rpc).not.toHaveBeenCalledWith('retire_missing_ats_jobs', expect.anything());
  });

  it('reads the missing text of SmartRecruiters jobs', async () => {
    const source = 'https://api.smartrecruiters.com/v1/companies/Acme/postings?limit=100';
    fetchATSJobs.mockResolvedValueOnce({ jobs: [], total: 0, platform: 'smartrecruiters', slug: 'Acme', complete: true });
    fetchATSDescription.mockResolvedValueOnce('Run the shop.').mockRejectedValueOnce(new Error('timeout'));
    const { client, writes } = fakeClient(source, { jobs: [{ id: 'a', apply_url: 'https://x.test/a' }, { id: 'b', apply_url: 'https://x.test/b' }] });
    const result = await refreshStaleATSBoards(client, { budgetMs: 50_000 });
    expect(result).toMatchObject({ boardsRefreshed: 1, errors: 0 });
    expect(writes.filter(([table, , values]) => table === 'jobs' && values.description)).toEqual([
      ['jobs', 'update', { description: 'Run the shop.' }, { id: 'a' }],
    ]);
  });
});

describe('ATS board completion checkpoint', () => {
  it('checkpoints a successful empty board independently of job timestamps', async () => {
    fetchATSJobs.mockResolvedValueOnce({ jobs: [], total: 0, platform: 'lever', slug: 'empty', complete: true });
    const checkpoint = vi.fn().mockResolvedValue({ error: null });
    const clear = vi.fn().mockResolvedValue({ error: null });
    const rpc = vi.fn(async (name: string) => {
      if (name === 'acquire_cron_lock') return { data: true, error: null };
      if (name === 'stale_ats_boards') return { data: [{ source_url: 'https://api.lever.co/v0/postings/empty' }], error: null };
      return { data: 0, error: null };
    });
    const done: any = { eq: () => done, error: null };
    const from = (name: string) => name === 'ats_board_checks'
      ? { upsert: checkpoint } : { delete: () => ({ eq: clear }), update: () => done };
    const result = await refreshStaleATSBoards({ rpc, from } as any, { budgetMs: 50_000 });
    expect(result).toMatchObject({ boardsRefreshed: 1, added: 0, errors: 0, timedOut: false });
    const payload = checkpoint.mock.calls[0][0];
    expect(Date.parse(payload.next_check_at) - Date.parse(payload.checked_at)).toBe(86_400_000);
    expect(rpc).toHaveBeenCalledWith('retire_missing_ats_jobs', expect.objectContaining({ p_seen_urls: [] }));
  });
});

describe('new career boards found in our own job links', () => {
  it('reads a couple of discovered boards first, then the stale ones', async () => {
    fetchATSJobs.mockReset();
    fetchATSJobs.mockResolvedValue({ jobs: [], total: 0, platform: 'lever', slug: 'x', error: 'Lever 503' });
    const rpc = vi.fn(async (name: string) => {
      if (name === 'acquire_cron_lock') return { data: true, error: null };
      if (name === 'discovered_ats_boards') return { data: [{ source_url: 'https://api.lever.co/v0/postings/newco?mode=json', linked_jobs: 3 }], error: null };
      if (name === 'stale_ats_boards') return { data: [{ source_url: 'https://api.lever.co/v0/postings/oldco' }], error: null };
      return { data: true, error: null };
    });
    const upsert = vi.fn().mockResolvedValue({ error: null });
    const result = await refreshStaleATSBoards({ rpc, from: () => ({ upsert }) } as any, { budgetMs: 80_000, discover: 2 });
    expect(rpc).toHaveBeenCalledWith('discovered_ats_boards', { p_limit: 2 });
    expect(fetchATSJobs.mock.calls.map(c => c[1])).toEqual(['newco', 'oldco']);
    expect(result).toMatchObject({ boardsConsidered: 2, discovered: 1 });
    fetchATSJobs.mockReset();
  });

  it('carries on with the stale boards when the discovery list is unavailable', async () => {
    fetchATSJobs.mockReset();
    fetchATSJobs.mockResolvedValue({ jobs: [], total: 0, platform: 'lever', slug: 'x', error: 'Lever 503' });
    const rpc = vi.fn(async (name: string) => {
      if (name === 'acquire_cron_lock') return { data: true, error: null };
      if (name === 'discovered_ats_boards') return { data: null, error: { message: 'function does not exist' } };
      if (name === 'stale_ats_boards') return { data: [{ source_url: 'https://api.lever.co/v0/postings/oldco' }], error: null };
      return { data: true, error: null };
    });
    const upsert = vi.fn().mockResolvedValue({ error: null });
    const result = await refreshStaleATSBoards({ rpc, from: () => ({ upsert }) } as any, { budgetMs: 80_000, discover: 2 });
    expect(result.error).toBeUndefined();
    expect(fetchATSJobs.mock.calls.map(c => c[1])).toEqual(['oldco']);
    fetchATSJobs.mockReset();
  });

  it('does not look for new boards unless asked', async () => {
    const rpc = vi.fn(async (name: string) => (name === 'acquire_cron_lock' ? { data: true, error: null } : { data: [], error: null }));
    await refreshStaleATSBoards({ rpc } as any, { budgetMs: 80_000 });
    expect(rpc).not.toHaveBeenCalledWith('discovered_ats_boards', expect.anything());
  });
});
