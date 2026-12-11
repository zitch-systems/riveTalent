// POST /api/admin/users/bulk { action: 'delete' } — W3: each user's legacy
// Paystack recurring subscription is disabled before that user is deleted.
// Failures are logged and reported per id but never block the deletion.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { makeSupabaseMock } from '@/lib/test/supabase-mock';

const A = '22222222-2222-4222-8222-222222222222';
const B = '33333333-3333-4333-8333-333333333333';
const events: string[] = [];
const logged: Array<Record<string, unknown>> = [];
const audits: Array<Record<string, any>> = [];
let outcomes: Record<string, { status: string; reason?: string }>;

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
    ...makeSupabaseMock(() => ({})),
    auth: { admin: { deleteUser: async (id: string) => { events.push(`delete ${id}`); return { error: null }; } } },
  }),
}));

const { POST } = await import('./route');
const post = (body: unknown) => POST(new NextRequest('https://x.test/api/admin/users/bulk', {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
}));

beforeEach(() => {
  events.length = 0; logged.length = 0; audits.length = 0;
  outcomes = {};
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

  it('non-delete actions never touch Paystack', async () => {
    await post({ action: 'suspend', userIds: [A] });
    expect(events).toEqual([]);
  });
});
