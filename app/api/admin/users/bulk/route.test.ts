// POST /api/admin/users/bulk { action: 'delete' } — W3: each user's legacy
// Paystack recurring subscription is disabled before that user is deleted.
// Failures are logged and reported per id but never block the deletion. A user
// whose files can't be removed is kept.
// { action: 'set_plan' } — paid plans get an end date: see lib/admin/paid-time.ts.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { makeSupabaseMock } from '@/lib/test/supabase-mock';
import { makeFakeStorage } from '@/lib/test/storage-mock';

const A = '22222222-2222-4222-8222-222222222222';
const B = '33333333-3333-4333-8333-333333333333';
const FAILS = '44444444-4444-4444-8444-444444444444';
const events: string[] = [];
const logged: Array<Record<string, unknown>> = [];
const audits: Array<Record<string, any>> = [];
let outcomes: Record<string, { status: string; reason?: string }>;
let filesFailFor: string | undefined;
const given: Array<[string, string]> = [];
const ended: string[][] = [];

vi.mock('@/lib/admin/paid-time', () => ({
  givePaidTime: async (_db: unknown, id: string, selection: string) => {
    if (id === FAILS) throw new Error('down');
    given.push([id, selection]);
  },
  endPaidTime: async (_db: unknown, ids: string[]) => { ended.push(ids); return ids.length; },
}));

vi.mock('@/lib/admin/auth', () => ({
  requireAdmin: async () => ({ ok: true, adminId: 'admin-1', adminEmail: 'admin@example.com' }),
}));
vi.mock('@/lib/admin/audit', () => ({ recordAdminAction: async (a: Record<string, unknown>) => { audits.push(a); } }));
vi.mock('@/lib/log', () => ({
  logInfo: () => {}, logWarn: () => {},
  logError: (e: Record<string, unknown>) => { logged.push(e); },
}));
vi.mock('@/lib/paystack/disable-subscription', () => ({
  disablePaystackSubscriptionForUser: async (_db: unknown, id: string, source: string) => {
    events.push(`disable ${id} ${source}`);
    return outcomes[id] ?? { status: 'not_applicable' };
  },
}));
vi.mock('@/lib/supabase/server', () => ({
  createAdminSupabaseClient: () => ({
    // Everyone asked for is an ordinary member.
    ...makeSupabaseMock((ctx) => ctx.steps.includes('in')
      ? { data: (ctx.args[ctx.steps.indexOf('in')][1] as string[]).map(id => ({ id })) } : {}),
    ...makeFakeStorage({}, { failOn: (call) => call.path === filesFailFor ? 'storage down' : undefined }).client,
    auth: { admin: { deleteUser: async (id: string) => { events.push(`delete ${id}`); return { error: null }; } } },
  }),
}));

const { POST } = await import('./route');
const post = (body: unknown) => POST(new NextRequest('https://x.test/api/admin/users/bulk', {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
}));

beforeEach(() => {
  events.length = 0; logged.length = 0; audits.length = 0; given.length = 0; ended.length = 0;
  outcomes = {};
  filesFailFor = undefined;
});

describe('bulk delete', () => {
  it('disables each Paystack subscription before deleting that user', async () => {
    outcomes = { [A]: { status: 'disabled' } };
    const res = await post({ action: 'delete', userIds: [A, B] });
    expect(res.status).toBe(200);
    for (const id of [A, B]) {
      expect(events.indexOf(`disable ${id} admin_bulk_delete`)).toBeGreaterThanOrEqual(0);
      expect(events.indexOf(`disable ${id} admin_bulk_delete`)).toBeLessThan(events.indexOf(`delete ${id}`));
    }
    const body = await res.json();
    expect(body.results).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: A, ok: true, paystack_disable: 'disabled' }),
      expect.objectContaining({ id: B, ok: true, paystack_disable: 'not_applicable' }),
    ]));
  });

  it('logs a Paystack failure per id and still deletes', async () => {
    outcomes = { [B]: { status: 'failed', reason: 'http_400' } };
    const res = await post({ action: 'delete', userIds: [A, B] });
    const body = await res.json();
    expect(body.succeeded).toBe(2);
    expect(events).toContain(`delete ${B}`);
    expect(logged).toEqual([expect.objectContaining({
      event: 'admin.users.bulk_delete.paystack_disable_failed', target_user_id: B, reason: 'http_400',
    })]);
    expect(audits[0].metadata).toMatchObject({ paystack_disable_failed: 1 });
  });

  it('keeps a user whose files can’t be removed, and deletes the others', async () => {
    filesFailFor = A;
    const body = await (await post({ action: 'delete', userIds: [A, B] })).json();
    expect(body).toMatchObject({ success: false, succeeded: 1, failed: 1 });
    expect(events).not.toContain(`disable ${A} admin_bulk_delete`);
    expect(events).not.toContain(`delete ${A}`);
    expect(events).toContain(`delete ${B}`);
  });

  it('non-delete actions never touch Paystack', async () => {
    await post({ action: 'suspend', userIds: [A] });
    expect(events).toEqual([]);
  });
});

describe('bulk set_plan', () => {
  it('gives each member paid time, and says how many failed', async () => {
    const body = await (await post({ action: 'set_plan', plan: 'pro', userIds: [A, B, FAILS] })).json();
    expect(body).toEqual({ success: false, affected: 2, failed: 1, target_count: 3 });
    expect(given).toEqual([[A, 'pro'], [B, 'pro']]);
    expect(audits[0].metadata).toEqual({ plan: 'pro', count: 2, failed: 1, target_count: 3 });
  });

  it('ends paid time for Free, and refuses Admin', async () => {
    expect(await (await post({ action: 'set_plan', plan: 'free', userIds: [A, B] })).json()).toMatchObject({ affected: 2, failed: 0 });
    expect(ended).toEqual([[A, B]]);
    expect((await post({ action: 'set_plan', plan: 'admin', userIds: [A] })).status).toBe(400);
  });
});
