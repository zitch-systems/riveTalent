// Admin changes to a job: creating, editing, publishing, hiding and restoring.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { makeSupabaseMock, type QueryContext } from '@/lib/test/supabase-mock';
import { ADMIN_REMOVED } from '@/lib/jobs-visibility';

let queries: QueryContext[];
let answer: (ctx: QueryContext) => { data?: unknown; error?: unknown; count?: number };
const audits: any[] = [];
vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: async () => ({}),
  createAdminSupabaseClient: () => makeSupabaseMock(ctx => { queries.push(ctx); return answer(ctx); }),
}));
vi.mock('@/lib/auth/requester-plan', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/auth/requester-plan')>(),
  getRequesterPlan: async () => 'admin',
}));
vi.mock('@/lib/rate-limit', () => ({ rateLimit: () => ({ success: true }), getIP: () => 'test' }));
vi.mock('@/lib/admin/auth', () => ({ requireAdmin: async () => ({ ok: true, adminId: 'a', adminEmail: 'a@example.com' }) }));
vi.mock('@/lib/admin/audit', () => ({ recordAdminAction: async (a: unknown) => { audits.push(a); } }));
vi.mock('@/lib/log', () => ({ logError: () => {}, logWarn: () => {} }));
vi.mock('next/cache', () => ({ revalidatePath: () => {}, revalidateTag: () => {} }));

const { DELETE, GET, PATCH, POST } = await import('./route');
const url = 'https://example.test/api/jobs?id=12345678-1234-4234-8234-123456789abc';
const edit = (body: object) => PATCH(new NextRequest(url, { method: 'PATCH', body: JSON.stringify(body) }));
const create = (body: object) => POST(new NextRequest(url, { method: 'POST', body: JSON.stringify({ title: 'Designer', company: 'Acme', ...body }) }));

beforeEach(() => {
  queries = [];
  audits.length = 0;
  answer = () => ({ data: { id: 'job', title: 'Designer', company: 'Acme', source: 'manual' } });
});

describe('creating and editing', () => {
  it('stores a blank apply link as none, so a second email-only job can be posted', async () => {
    expect((await create({ applyUrl: '', applyEmail: 'jobs@example.com' })).status).toBe(201);
    expect(queries[0].payload).toMatchObject({ apply_url: null, apply_email: 'jobs@example.com' });
    await edit({ applyUrl: '' });
    expect(queries[1].payload).toEqual({ apply_url: null });
  });

  it('refuses a job nobody could apply to', async () => {
    expect((await create({ applyUrl: '', applyEmail: '' })).status).toBe(400);
    expect(queries).toEqual([]);
  });

  it('publishing starts the 60 days again', async () => {
    await edit({ isActive: true });
    const { is_active, last_seen_at } = queries[0].payload as any;
    expect(is_active).toBe(true);
    expect(Date.now() - Date.parse(last_seen_at)).toBeLessThan(5000);
    await edit({ isActive: false });
    expect(queries[1].payload).toEqual({ is_active: false });
  });
});

describe('hiding and restoring', () => {
  it('removing keeps the row, hidden, so the next import can’t bring the job back', async () => {
    expect((await DELETE(new NextRequest(url, { method: 'DELETE' }))).status).toBe(200);
    expect(queries[0].steps).not.toContain('delete');
    expect(queries[0].payload).toEqual({ is_active: false, flagged: true, flagged_reason: ADMIN_REMOVED });
    expect(audits[0]).toMatchObject({ action: 'job.delete', metadata: { title: 'Designer', company: 'Acme' } });
  });

  it('clears a flag, but never sets one', async () => {
    await edit({ flagged: false });
    expect(queries[0].payload).toEqual({ flagged: false, flagged_reason: null });
    expect((await edit({ flagged: true })).status).toBe(400);
  });
});

it('offers only the pages the list can reach', async () => {
  answer = () => ({ data: [], count: 287_360 });
  const res = await GET(new NextRequest('https://example.test/api/jobs?visibility=all&perPage=50'));
  expect(await res.json()).toMatchObject({ total: 287_360, pages: 1000 });
});
