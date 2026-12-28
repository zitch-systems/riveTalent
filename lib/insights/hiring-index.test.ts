import { beforeEach, describe, expect, it, vi } from 'vitest';

const { from } = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }));
vi.mock('@/lib/supabase/server', () => ({ createAdminSupabaseClient: () => ({ from }) }));

import {
  dayLabel, formatPct, getHiringIndex, monthLabel, monthOverMonth, parseStats, pct,
  refreshHiringIndexSnapshot,
} from './hiring-index';

/** select().order().limit() resolving to `result`. */
function reads(result: unknown) {
  const limit = vi.fn().mockResolvedValue(result);
  const order = vi.fn(() => ({ limit }));
  const select = vi.fn(() => ({ order }));
  from.mockReturnValue({ select });
  return { select, order, limit };
}

const snap = (month: string, open: number, africa = 0, total = 0) => ({
  month, updatedAt: null,
  stats: parseStats({ open_jobs: open, remote: { total, checked: total, open_to_africa: africa } }),
});

beforeEach(() => { from.mockReset(); vi.useRealTimers(); });

describe('pure helpers', () => {
  it('gives percentages with one decimal', () => {
    expect(pct(1, 3)).toBe(33.3);
    expect(pct(2, 3)).toBe(66.7);
    expect(pct(0, 5)).toBe(0);
    expect(pct(3, 0)).toBeNull();
    expect(formatPct(5)).toBe('5.0%');
    expect(formatPct(null)).toBe('n/a');
  });

  it('labels months and days in UTC', () => {
    expect(monthLabel('2026-12-01')).toBe('December 2026');
    expect(monthLabel('2027-01-01')).toBe('January 2027');
    expect(dayLabel('2026-12-28T23:30:00+00:00')).toBe('28 December 2026');
    expect(dayLabel('nonsense')).toBeNull();
  });

  it('compares with the previous calendar month only', () => {
    const change = monthOverMonth([snap('2027-01-01', 120, 30, 100), snap('2026-12-01', 100, 20, 100)]);
    expect(change).toEqual({ previousMonth: '2026-12-01', openJobs: 20, africaPoints: 10 });
    expect(monthOverMonth([snap('2027-01-01', 120)])).toBeNull();
    expect(monthOverMonth([snap('2027-02-01', 120), snap('2026-12-01', 100)])).toBeNull();
  });

  it('has no share change when a month has no remote jobs', () => {
    expect(monthOverMonth([snap('2027-01-01', 1), snap('2026-12-01', 1)])?.africaPoints).toBeNull();
  });

  it('defaults bad numbers to 0 and bad lists to []', () => {
    const s = parseStats({
      open_jobs: 'many', new_7d: -1, remote: null, remote_where: 'x',
      fields: [null, { category: 'data', jobs: 40 }], move_to: [{ jobs: 2 }],
    });
    expect(s.open_jobs).toBe(0);
    expect(s.new_7d).toBe(0);
    expect(s.remote).toEqual({ total: 0, checked: 0, worldwide: 0, open_to_africa: 0, open_to_nigeria: 0, not_stated: 0, us_only: 0 });
    expect(s.remote_where).toEqual([]);
    expect(s.fields).toEqual([{ category: 'data', jobs: 40, open_to_africa: 0 }]);
    expect(s.move_to).toEqual([]);
    expect(s.relocation).toEqual({ relocation: 0, visa: 0, either: 0 });
    expect(s.generated_at).toBeNull();
    expect(parseStats(null).open_jobs).toBe(0);
  });
});

describe('getHiringIndex', () => {
  it.each(['42P01', 'PGRST205'])('returns null when the table is missing (%s)', async (code) => {
    reads({ data: null, error: { code, message: 'missing' } });
    await expect(getHiringIndex()).resolves.toBeNull();
  });

  it('returns null when there are no rows', async () => {
    reads({ data: [], error: null });
    await expect(getHiringIndex()).resolves.toBeNull();
  });

  it('throws other errors, so a failed read is not cached', async () => {
    reads({ data: null, error: { code: '57014', message: 'timeout' } });
    await expect(getHiringIndex()).rejects.toThrow('timeout');
  });

  it('reads the last 13 months, newest first', async () => {
    const { order, limit } = reads({
      data: [{ month: '2026-12-01', stats: { open_jobs: 7 }, updated_at: '2026-12-28T01:00:00Z' }],
      error: null,
    });
    const index = await getHiringIndex();
    expect(from).toHaveBeenCalledWith('hiring_index_snapshots');
    expect(order).toHaveBeenCalledWith('month', { ascending: false });
    expect(limit).toHaveBeenCalledWith(13);
    expect(index).toEqual([expect.objectContaining({ month: '2026-12-01', updatedAt: '2026-12-28T01:00:00Z' })]);
    expect(index?.[0].stats.open_jobs).toBe(7);
  });
});

describe('refreshHiringIndexSnapshot', () => {
  const stats = { open_jobs: 5 };
  function client(rpcResult: unknown, upsertResult: unknown = { error: null }) {
    const upsert = vi.fn().mockResolvedValue(upsertResult);
    const rpc = vi.fn().mockResolvedValue(rpcResult);
    const table = vi.fn(() => ({ upsert }));
    return { db: { rpc, from: table } as never, rpc, table, upsert };
  }

  it('upserts the current UTC month', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-31T23:59:00Z'));
    const c = client({ data: stats, error: null });
    await expect(refreshHiringIndexSnapshot(c.db)).resolves.toEqual({ ok: true });
    expect(c.rpc).toHaveBeenCalledWith('hiring_index_stats');
    expect(c.table).toHaveBeenCalledWith('hiring_index_snapshots');
    expect(c.upsert).toHaveBeenCalledWith(
      { month: '2026-12-01', stats, updated_at: '2026-12-31T23:59:00.000Z' },
      { onConflict: 'month' },
    );
  });

  it('writes nothing when the count fails or is empty', async () => {
    for (const result of [{ data: null, error: { message: 'boom' } }, { data: null, error: null }]) {
      const c = client(result);
      const out = await refreshHiringIndexSnapshot(c.db);
      expect(out.ok).toBe(false);
      expect(out.error).toBeTruthy();
      expect(c.upsert).not.toHaveBeenCalled();
    }
  });

  it('reports a failed write and a thrown error', async () => {
    const c = client({ data: stats, error: null }, { error: { message: 'denied' } });
    await expect(refreshHiringIndexSnapshot(c.db)).resolves.toEqual({ ok: false, error: 'denied' });
    const broken = { rpc: () => Promise.reject(new Error('offline')) } as never;
    await expect(refreshHiringIndexSnapshot(broken)).resolves.toEqual({ ok: false, error: 'offline' });
  });
});
