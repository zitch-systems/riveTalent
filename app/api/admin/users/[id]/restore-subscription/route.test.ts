// B4: restore must extend from greatest(now, current expiry) and never shorten
// or downgrade an existing entitlement. The arithmetic lives in the atomic SQL
// RPC admin_restore_entitlement (tested with PGlite in
// tests/payment-fulfillment.test.mjs); this pins that the route uses it and
// performs no independent, non-transactional profile/subscription writes.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { makeSupabaseMock, type QueryResolver } from '@/lib/test/supabase-mock';

const USER = '11111111-1111-4111-8111-111111111111';
let resolver: QueryResolver;
let rpcResolver: (name: string, args: unknown) => { data?: unknown; error?: unknown };
const rpcCalls: Array<{ name: string; args: unknown }> = [];
const writes: string[] = [];
const audits: unknown[] = [];

vi.mock('@/lib/admin/auth', () => ({
  requireAdmin: async () => ({ ok: true, adminId: 'admin-1', adminEmail: 'admin@example.com' }),
}));
vi.mock('@/lib/admin/audit', () => ({ recordAdminAction: async (a: unknown) => { audits.push(a); } }));
vi.mock('@/lib/log', () => ({ logInfo: () => {}, logWarn: () => {}, logError: () => {} }));
vi.mock('@/lib/supabase/server', () => ({
  createAdminSupabaseClient: () => makeSupabaseMock(
    (ctx) => {
      if (ctx.steps.some(s => s === 'update' || s === 'upsert' || s === 'insert')) writes.push(ctx.table);
      return resolver(ctx);
    },
    (name, args) => { rpcCalls.push({ name, args }); return rpcResolver(name, args); },
  ),
}));

const { POST } = await import('./route');
const call = (plan: string) => POST(
  new NextRequest(`https://x.test/api/admin/users/${USER}/restore-subscription`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ plan }),
  }),
  { params: Promise.resolve({ id: USER }) },
);

beforeEach(() => {
  rpcCalls.length = 0; writes.length = 0; audits.length = 0;
  resolver = (ctx) => ctx.table === 'profiles'
    ? { data: { email: 'pro@example.com', role: 'user', plan: 'pro', plan_expires_at: '2027-06-01T00:00:00Z' } }
    : {};
  rpcResolver = () => ({
    data: { plan: 'pro', billing: 'annually', expires_at: '2027-06-02T00:00:00Z',
      previous_plan: 'pro', previous_expires_at: '2027-06-01T00:00:00Z', extended_existing: true },
    error: null,
  });
});

describe('POST /api/admin/users/[id]/restore-subscription', () => {
  it('restores a Day Pass for an annual Pro user by extending, not replacing, the entitlement', async () => {
    const res = await call('daily');
    expect(res.status).toBe(200);
    expect(rpcCalls).toEqual([{ name: 'admin_restore_entitlement', args: { p_user_id: USER, p_selection: 'daily' } }]);
    expect(writes).toEqual([]); // no independent, non-atomic writes
    const body = await res.json();
    expect(body).toMatchObject({ success: true, plan: 'pro', expires_at: '2027-06-02T00:00:00Z' });
    expect(audits).toEqual([expect.objectContaining({
      action: 'user.restore_subscription',
      metadata: expect.objectContaining({ previous_expires_at: '2027-06-01T00:00:00Z', extended_existing: true }),
    })]);
  });

  it('returns 500 without claiming success when the atomic restore fails', async () => {
    rpcResolver = () => ({ data: null, error: { message: 'constraint xyz' } });
    const res = await call('pro');
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toMatch(/xyz/);
    expect(audits).toHaveLength(0);
  });

  it('keeps the input, existence and admin guards', async () => {
    expect((await call('enterprise')).status).toBe(400);
    resolver = () => ({ data: null });
    expect((await call('pro')).status).toBe(404);
    resolver = () => ({ data: { role: 'admin', plan: 'admin' } });
    expect((await call('pro')).status).toBe(400);
    expect(rpcCalls).toHaveLength(0);
  });
});
