import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { makeSupabaseMock, type QueryContext } from '@/lib/test/supabase-mock';

const queries: QueryContext[] = [];
vi.mock('@/lib/admin/auth', () => ({ requireAdmin: async () => ({ ok: true, adminId: 'admin', adminEmail: 'admin@example.com' }) }));
vi.mock('@/lib/admin/audit', () => ({ recordAdminAction: async () => {} }));
vi.mock('@/lib/log', () => ({ logError: () => {}, logInfo: () => {}, logWarn: () => {} }));
vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
vi.mock('@/lib/ats-engine', () => ({ fetchATSJobs: async () => ({
  jobs: [{ title: 'Clerk', company: 'Acme', applyUrl: 'https://acme.test/1', sourceUrl: 'https://acme.test/board' }],
  total: 1, platform: 'greenhouse', slug: 'acme', complete: true,
}) }));
vi.mock('@/lib/supabase/server', () => ({
  createAdminSupabaseClient: () => makeSupabaseMock(ctx => { queries.push(ctx); return { data: [], error: null, count: 2 }; }, () => ({ data: 0, error: null })),
}));

const remove = (await import('./remove/route')).POST;
const refresh = (await import('./refresh/route')).POST;
const post = (body: object) => new NextRequest('https://x.test', { method: 'POST', body: JSON.stringify({ company: 'Acme', ...body }) });
const updates = () => queries.filter(q => q.table === 'jobs' && q.steps.includes('update'));

beforeEach(() => { queries.length = 0; });

describe('removing a company and bringing it back', () => {
  it('hides the company under a reason of its own', async () => {
    expect((await remove(post({}))).status).toBe(200);
    expect(updates()[0].payload).toEqual({ is_active: false, flagged: true, flagged_reason: 'admin_removed_company' });
  });

  it('brings back what the removal hid, not the jobs removed one at a time', async () => {
    expect((await refresh(post({ platform: 'greenhouse', slug: 'acme', restore: true }))).status).toBe(200);
    expect(updates()).toHaveLength(1);
    expect(updates()[0].eq).toMatchObject({ source_url: 'https://acme.test/board', flagged_reason: 'admin_removed_company' });
  });

  it('brings nothing back when all companies are refreshed', async () => {
    expect((await refresh(post({ platform: 'greenhouse', slug: 'acme' }))).status).toBe(200);
    expect(updates()).toHaveLength(0);
  });
});
