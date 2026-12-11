// DELETE /api/admin/users/[id] — W3: a legacy Paystack recurring subscription
// is disabled before the account is deleted; a failure is surfaced (logged +
// returned to the admin) but never blocks the deletion.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { makeSupabaseMock } from '@/lib/test/supabase-mock';

const TARGET = '22222222-2222-4222-8222-222222222222';
const events: string[] = [];
const logged: Array<Record<string, unknown>> = [];
const audits: Array<Record<string, any>> = [];
let disableOutcome: { status: string; reason?: string };
let deleteError: { message: string } | null;

vi.mock('@/lib/admin/auth', () => ({
  requireAdmin: async () => ({ ok: true, adminId: 'admin-1', adminEmail: 'admin@example.com' }),
}));
vi.mock('@/lib/admin/audit', () => ({ recordAdminAction: async (a: Record<string, unknown>) => { audits.push(a); } }));
vi.mock('@/lib/referral/code', () => ({ ensureAgentReferralCode: async () => null }));
vi.mock('@/lib/log', () => ({
  logInfo: () => {}, logWarn: () => {},
  logError: (e: Record<string, unknown>) => { logged.push(e); },
}));
vi.mock('@/lib/paystack/disable-subscription', () => ({
  disablePaystackSubscriptionForUser: async (_db: unknown, id: string, source: string) => {
    events.push(`disable ${id} ${source}`);
    return disableOutcome;
  },
}));
vi.mock('@/lib/supabase/server', () => ({
  createAdminSupabaseClient: () => ({
    ...makeSupabaseMock((ctx) => {
      if (ctx.table === 'subscriptions' && ctx.steps.includes('update')) events.push('cancel local');
      if (ctx.table === 'profiles') return { data: { email: 'gone@example.com' } };
      return {};
    }),
    auth: { admin: { deleteUser: async (id: string) => { events.push(`delete ${id}`); return { error: deleteError }; } } },
  }),
}));

const { DELETE } = await import('./route');
const del = (id = TARGET) => DELETE(
  new NextRequest(`https://x.test/api/admin/users/${id}`, { method: 'DELETE' }),
  { params: Promise.resolve({ id }) },
);

beforeEach(() => {
  events.length = 0; logged.length = 0; audits.length = 0;
  disableOutcome = { status: 'disabled' };
  deleteError = null;
});

describe('DELETE /api/admin/users/[id]', () => {
  it('disables the Paystack subscription before deleting the user', async () => {
    const res = await del();
    expect(res.status).toBe(200);
    expect(events.indexOf(`disable ${TARGET} admin_delete`)).toBeLessThan(events.indexOf(`delete ${TARGET}`));
    expect(await res.json()).toMatchObject({ success: true, paystack_disable: 'disabled' });
  });

  it('logs and reports a Paystack failure without blocking the deletion', async () => {
    disableOutcome = { status: 'failed', reason: 'missing_email_token' };
    const res = await del();
    expect(res.status).toBe(200);
    expect(events).toContain(`delete ${TARGET}`);
    expect(await res.json()).toMatchObject({ paystack_disable: 'failed' });
    expect(logged).toEqual([expect.objectContaining({
      event: 'admin.user.paystack_disable_failed', target_user_id: TARGET, reason: 'missing_email_token',
    })]);
    expect(audits[0].metadata).toMatchObject({ paystack_disable: 'failed' });
  });

  it('never touches Paystack for self-deletion or a bad id', async () => {
    expect((await del('admin-1')).status).toBe(400);
    expect((await del('not-a-uuid')).status).toBe(400);
    expect(events).toEqual([]);
  });
});
