import { beforeEach, describe, expect, it, vi } from 'vitest';

let rules: Record<string, unknown>;
let ai: Record<string, unknown>;
let snapshotRow: { updated_at: string } | null;
let locked: boolean;
const refresh = vi.fn();
const released = vi.fn();
const revalidateTag = vi.fn();
const runAiPass = vi.fn(async () => ai);
const runRulesPass = vi.fn(async (_db: unknown, _options: Record<string, number>) => rules);

vi.mock('@/lib/cron-auth', () => ({ requireCronSecret: () => ({ ok: true }) }));
vi.mock('@/lib/log', () => ({ logError: () => {}, logWarn: () => {} }));
vi.mock('next/cache', () => ({ revalidateTag }));
vi.mock('@/lib/cron-lock', () => ({
  acquireCronLock: async () => ({ handle: locked ? null : { name: 'hiring-check', ownerToken: 't' }, error: null }),
  releaseCronLock: released,
}));
vi.mock('@/lib/supabase/server', () => ({
  createAdminSupabaseClient: () => ({
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: snapshotRow, error: null }) }) }) }),
  }),
}));
vi.mock('@/lib/ai/provider', () => ({ loadActiveAiConfig: async () => ({ providerId: 'claude', apiKey: 'k', model: 'm' }) }));
vi.mock('@/lib/jobs/hiring-check', () => ({ runRulesPass, runAiPass }));
vi.mock('@/lib/insights/hiring-index', () => ({ refreshHiringIndexSnapshot: refresh }));

const { GET } = await import('./route');

beforeEach(() => {
  rules = { read: 10, written: 10, done: true, error: null };
  ai = { checked: 3, skipped: null, error: null };
  snapshotRow = { updated_at: new Date().toISOString() };
  locked = false;
  refresh.mockReset().mockResolvedValue({ ok: true });
  released.mockReset();
  revalidateTag.mockReset();
  runAiPass.mockClear();
  runRulesPass.mockClear();
});

describe('hiring cron', () => {
  it('runs both passes and leaves a fresh snapshot alone', async () => {
    const res = await GET({} as any);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ success: true, rules: { written: 10 }, ai: { checked: 3 }, snapshot: 'fresh' });
    expect(refresh).not.toHaveBeenCalled();
    expect(released).toHaveBeenCalledOnce();
  });

  it('refreshes this month once a day, after the backlog is done, and flushes the page', async () => {
    snapshotRow = { updated_at: new Date(Date.now() - 25 * 3600_000).toISOString() };
    const res = await GET({} as any);
    expect(await res.json()).toMatchObject({ snapshot: 'refreshed' });
    expect(refresh).toHaveBeenCalledOnce();
    expect(revalidateTag).toHaveBeenCalledWith('hiring-index', 'max');
  });

  it('takes the first snapshot of a month', async () => {
    snapshotRow = null;
    await GET({} as any);
    expect(refresh).toHaveBeenCalledOnce();
  });

  it('waits for the backlog before counting, so the numbers are not half-checked', async () => {
    snapshotRow = null;
    rules.done = false;
    const res = await GET({} as any);
    expect(await res.json()).toMatchObject({ snapshot: 'waiting' });
    expect(refresh).not.toHaveBeenCalled();
  });

  it('skips quietly when another run holds the lock', async () => {
    locked = true;
    const res = await GET({} as any);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ success: true, skipped: 'locked' });
    expect(runAiPass).not.toHaveBeenCalled();
  });

  it('fails loudly when the database functions are missing', async () => {
    rules = { read: 0, written: 0, done: false, error: 'function jobs_hiring_backlog does not exist' };
    const res = await GET({} as any);
    expect(res.status).toBe(500);
    expect(await res.json()).toMatchObject({ success: false });
    expect(released).toHaveBeenCalledOnce();
  });

  it('keeps the location writes small: never more than 100 rows in one database call', async () => {
    await GET({} as any);
    const options = runRulesPass.mock.calls[0][1];
    expect(options.writeChunk ?? 100).toBeLessThanOrEqual(100);
  });

  it('still reads ads with the AI when a location write times out, and reports the failure', async () => {
    rules = { read: 1000, written: 400, done: false, error: 'canceling statement due to statement timeout' };
    const res = await GET({} as any);
    expect(runAiPass).toHaveBeenCalledOnce();
    expect(res.status).toBe(500);
    expect(await res.json()).toMatchObject({ success: false, rules: { written: 400 }, ai: { checked: 3 }, snapshot: 'fresh' });
    expect(released).toHaveBeenCalledOnce();
  });

  it('reports an AI outage without losing the location work', async () => {
    ai = { checked: 0, skipped: null, error: 'Anthropic 529' };
    const res = await GET({} as any);
    expect(res.status).toBe(502);
    expect(await res.json()).toMatchObject({ success: false, rules: { written: 10 }, ai: { error: 'Anthropic 529' } });
  });
});
