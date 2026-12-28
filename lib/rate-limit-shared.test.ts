import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ client: null as any }));
vi.mock('@/lib/supabase/server', () => ({
  createAdminSupabaseClient: () => { if (!db.client) throw new Error('not configured'); return db.client; },
}));
vi.mock('@/lib/log', () => ({ logWarn: () => {} }));
const { sharedRateLimit } = await import('./rate-limit-shared');

const DAY = 86_400_000;

/** The counter table with consume_rate_limit()'s rules. */
function counter() {
  const hits = new Map<string, number>();
  const rpc = vi.fn(async (_name: string, { p_key, p_limit }: any) => {
    const used = hits.get(p_key) ?? 0;
    if (used >= p_limit) return { data: { allowed: false, remaining: 0, retry_after_ms: 5000 }, error: null };
    hits.set(p_key, used + 1);
    return { data: { allowed: true, remaining: p_limit - used - 1, retry_after_ms: 0 }, error: null };
  });
  const write = (apply: (key: string) => void) => {
    const filters: Record<string, unknown> = {};
    const query: any = {
      eq: (column: string, value: unknown) => { filters[column] = value; return query; },
      then: (done: any) => { if (hits.get(filters.key as string) === filters.hits) apply(filters.key as string); return done({ error: null }); },
    };
    return query;
  };
  const from = () => ({
    select: () => ({ eq: (_: string, key: string) => ({ maybeSingle: async () => ({ data: hits.has(key) ? { hits: hits.get(key) } : null }) }) }),
    update: (row: { hits: number }) => write(key => {
      if (row.hits < 1) throw new Error('violates check constraint "api_rate_limits_hits_check"');
      hits.set(key, row.hits);
    }),
    delete: () => write(key => { hits.delete(key); }),
  });
  return { client: { rpc, from }, rpc, hits };
}

beforeEach(() => { db.client = null; });

describe('sharedRateLimit', () => {
  it('counts in the database, under the key the mobile functions use', async () => {
    const store = counter(); db.client = store.client;
    expect(await sharedRateLimit('ai:cv:u1', 2, DAY)).toMatchObject({ success: true, remaining: 1 });
    expect(store.rpc).toHaveBeenCalledWith('consume_rate_limit', { p_key: 'ai:cv:u1', p_limit: 2, p_window_ms: DAY });
    await sharedRateLimit('ai:cv:u1', 2, DAY);
    expect((await sharedRateLimit('ai:cv:u1', 2, DAY)).success).toBe(false);
  });

  it('gives a turn back, including the only one', async () => {
    const store = counter(); db.client = store.client;
    const only = await sharedRateLimit('ai:cv:u2', 1, DAY);
    await only.refund();
    expect(store.hits.has('ai:cv:u2')).toBe(false);
    await sharedRateLimit('ai:cv:u2', 3, DAY);
    const second = await sharedRateLimit('ai:cv:u2', 3, DAY);
    await second.refund();
    expect(store.hits.get('ai:cv:u2')).toBe(1);
  });

  it('counts on its own when the database cannot answer', async () => {
    for (const client of [null, { rpc: async () => ({ data: null, error: { message: 'timeout' } }) }]) {
      db.client = client;
      const key = `ai:cv:${Math.random()}`;
      const first = await sharedRateLimit(key, 1, DAY);
      expect(first.success).toBe(true);
      expect((await sharedRateLimit(key, 1, DAY)).success).toBe(false);
      await first.refund();
      expect((await sharedRateLimit(key, 1, DAY)).success).toBe(true);
    }
  });
});
