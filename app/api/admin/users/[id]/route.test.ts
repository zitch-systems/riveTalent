// DELETE /api/admin/users/[id] — the user's files go first, and the account
// stays if they can't be removed. W3: a legacy Paystack recurring subscription
// is disabled before the account is deleted; a failure is surfaced (logged +
// returned to the admin) but never blocks the deletion.
// PATCH — a plan name alone is never enough: see lib/admin/paid-time.ts.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { makeSupabaseMock, type QueryContext } from '@/lib/test/supabase-mock';
import { makeFakeStorage, type FakeStorage } from '@/lib/test/storage-mock';

const TARGET = '22222222-2222-4222-8222-222222222222';
const events: string[] = [];
const logged: Array<Record<string, unknown>> = [];
const audits: Array<Record<string, any>> = [];
let disableOutcome: { status: string; reason?: string };
let deleteError: { message: string } | null;
let files: FakeStorage;
let filesFail: string | undefined;
let targetRole: string;
const writes: QueryContext[] = [];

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
      if (ctx.payload) {
        writes.push(ctx);
        // endPaidTime leaves admins out, and reports the rows it changed.
        if (ctx.steps.includes('neq')) return { data: targetRole === 'admin' ? [] : [{ id: TARGET }] };
      }
      if (ctx.table === 'subscriptions' && ctx.steps.includes('update')) events.push('cancel local');
      if (ctx.table === 'profiles') return { data: { email: 'gone@example.com' } };
      return {};
    }),
    ...files.client,
    auth: { admin: { deleteUser: async (id: string) => { events.push(`delete ${id}`); return { error: deleteError }; } } },
  }),
}));

const { DELETE, PATCH } = await import('./route');
const patch = (body: unknown) => PATCH(
  new NextRequest(`https://x.test/api/admin/users/${TARGET}`, { method: 'PATCH', body: JSON.stringify(body) }),
  { params: Promise.resolve({ id: TARGET }) },
);
const del = (id = TARGET) => DELETE(
  new NextRequest(`https://x.test/api/admin/users/${id}`, { method: 'DELETE' }),
  { params: Promise.resolve({ id }) },
);

beforeEach(() => {
  events.length = 0; logged.length = 0; audits.length = 0; writes.length = 0;
  disableOutcome = { status: 'disabled' };
  deleteError = null;
  targetRole = 'user';
  filesFail = undefined;
  files = makeFakeStorage(
    { cvs: [`${TARGET}/cv.pdf`, 'someone-else/cv.pdf'], avatars: [`${TARGET}/me.png`] },
    { log: events, failOn: () => filesFail },
  );
});

describe('DELETE /api/admin/users/[id]', () => {
  it('removes the user’s CV and photo first, and nobody else’s', async () => {
    expect((await del()).status).toBe(200);
    expect([...files.buckets.cvs]).toEqual(['someone-else/cv.pdf']);
    expect([...files.buckets.avatars]).toEqual([]);
    expect(events.lastIndexOf('remove avatars')).toBeLessThan(events.indexOf(`delete ${TARGET}`));
  });

  it('keeps the account when the files can’t be removed', async () => {
    filesFail = 'storage down';
    const res = await del();
    expect(res.status).toBe(500);
    expect((await res.json()).error).toMatch(/account was kept/);
    expect(events).toEqual(['list cvs']);
    expect(audits).toEqual([]);
  });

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

describe('PATCH /api/admin/users/[id]', () => {
  it('ends paid time, with its end date and subscription, when the plan becomes Free', async () => {
    expect((await patch({ plan: 'free' })).status).toBe(200);
    expect(writes.map(w => [w.table, w.payload])).toEqual([
      ['profiles', { updated_at: expect.any(String) }],
      ['profiles', { plan: 'free', plan_expires_at: null, updated_at: expect.any(String) }],
      ['subscriptions', { status: 'expired', current_period_end: expect.any(String), updated_at: expect.any(String) }],
    ]);
    expect(audits).toEqual([expect.objectContaining({ action: 'user.update_plan', metadata: { plan: 'free' } })]);
  });

  it('says so when the account is an admin', async () => {
    targetRole = 'admin';
    expect((await patch({ plan: 'free' })).status).toBe(400);
    expect(audits).toEqual([]);
  });

  it('refuses to set a paid plan without an end date', async () => {
    for (const plan of ['pro', 'daily']) expect((await patch({ plan })).status).toBe(400);
    expect(writes).toEqual([]);
  });
});
