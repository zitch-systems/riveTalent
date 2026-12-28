import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeSupabaseMock, type QueryResolver } from '@/lib/test/supabase-mock';

let resolver: QueryResolver = () => ({});
let ingestResult: any;
let reconcileResult: any;
let expiryResult: { data?: unknown; error?: unknown };
let stale: Array<{ data?: unknown; error?: unknown }>;
const rpcCalls: Array<{ name: string; args: unknown }> = [];

vi.mock('@/lib/cron-auth', () => ({
  requireCronSecret: () => ({ ok: true }),
}));
vi.mock('@/lib/supabase/server', () => ({
  createAdminSupabaseClient: () => makeSupabaseMock(
    (ctx) => resolver(ctx),
    (name, args) => {
      rpcCalls.push({ name, args });
      if (name === 'expire_subscriptions') return expiryResult;
      if (name === 'dedupe_jobs') return { data: 0 };
      if (name === 'archive_stale_jobs') return stale.shift() ?? { data: 0 };
      return {};
    },
  ),
}));
vi.mock('@/lib/ingest-pipeline', () => ({
  runIngest: async () => ingestResult,
}));
vi.mock('@/lib/paystack/reconcile', () => ({
  reconcilePaystackCharges: async () => reconcileResult,
}));
vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
vi.mock('@/lib/log', () => ({ logError: () => {}, logWarn: () => {} }));

const { GET } = await import('./route');

beforeEach(() => {
  resolver = (ctx) => {
    if (ctx.table === 'jobs' && ctx.steps.includes('select')) return { data: [] };
    if (ctx.table === 'paystack_webhook_events') return { count: 0 };
    return {};
  };
  ingestResult = {
    success: true,
    totalAdded: 0,
    results: { Remotive: 0 },
    paused: [],
    at: '2030-01-01T00:00:00Z',
  };
  reconcileResult = {
    checked: 0,
    credited: 0,
    skippedRecorded: 0,
    skippedActive: 0,
    errors: 0,
  };
  expiryResult = { data: { expiredDayPasses: 4, expiredPro: 6 } };
  stale = [];
  rpcCalls.length = 0;
});

describe('jobs no source has listed for 60 days', () => {
  const sweeps = () => rpcCalls.filter(call => call.name === 'archive_stale_jobs');

  it('keeps going until none are left', async () => {
    stale = [{ data: 100 }, { data: 100 }, { data: 37 }];
    const body = await (await GET({} as any)).json();
    expect(sweeps()).toHaveLength(4);
    expect(sweeps()[0].args).toEqual({ max_age_days: 60 });
    expect(body.freshness).toEqual({ deactivated: 237, staleAfterDays: 60, backlogRemaining: false });
    expect(body.success).toBe(true);
  });

  it('stops when its time is up and says that some are left', async () => {
    stale = Array.from({ length: 50 }, () => ({ data: 100 }));
    const start = Date.now();
    const clock = vi.spyOn(Date, 'now').mockImplementation(() => start + sweeps().length * 5_000);
    try {
      const body = await (await GET({} as any)).json();
      expect(body.freshness).toMatchObject({ deactivated: 400, backlogRemaining: true });
      expect(body.success).toBe(true);
    } finally {
      clock.mockRestore();
    }
  });

  it('reports a failure and still runs the other tasks', async () => {
    stale = [{ data: 100 }, { error: { message: 'canceling statement due to statement timeout' } }];
    const response = await GET({} as any);
    const body = await response.json();
    expect(response.status).toBe(500);
    expect(body.failures).toEqual(['freshness.stale_sweep']);
    expect(body.freshness.deactivated).toBe(100);
    expect(rpcCalls.map(call => call.name)).toContain('dedupe_jobs');
  });
});

describe('daily cron failure reporting', () => {
  it('uses atomic expiry and reports its counts in the existing daily shape', async () => {
    const response = await GET({} as any);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.expiry).toEqual({ expiredDayPasses: 4, expiredPro: 6 });
    expect(rpcCalls).toContainEqual({
      name: 'expire_subscriptions',
      args: { p_batch_size: 500 },
    });
  });

  it('returns 500 when the atomic expiry RPC fails', async () => {
    expiryResult = { error: { message: 'expiry RPC failed' } };

    const response = await GET({} as any);
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.success).toBe(false);
    expect(body.failures).toContain('expiry');
    expect(body.expiry.error).toBe('expiry RPC failed');
  });

  it('returns 500 when reconciliation completes with errors', async () => {
    reconcileResult = { ...reconcileResult, checked: 2, errors: 1 };

    const response = await GET({} as any);
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.failures).toContain('reconcile');
    expect(body.reconcile.errors).toBe(1);
  });

  it('marks source error strings failed but leaves paused/skipped sources nonfatal', async () => {
    ingestResult.results = {
      Remotive: 'error: HTTP 503',
      Jobicy: 'paused',
      RemoteOK: 'skipped: ingest time budget exhausted, runs next cycle',
    };

    const failedResponse = await GET({} as any);
    const failedBody = await failedResponse.json();
    expect(failedResponse.status).toBe(500);
    expect(failedBody.failures).toContain('ingest');
    expect(failedBody.ingest.errors).toEqual([{ source: 'Remotive', error: 'error: HTTP 503' }]);

    ingestResult.results = {
      Jobicy: 'paused',
      RemoteOK: 'skipped: ingest time budget exhausted, runs next cycle',
    };
    const expectedResponse = await GET({} as any);
    expect(expectedResponse.status).toBe(200);
  });
});
