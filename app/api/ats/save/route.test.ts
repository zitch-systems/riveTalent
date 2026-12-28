import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { makeSupabaseMock, type QueryContext } from '@/lib/test/supabase-mock';

const saved: Record<string, unknown>[] = [];
vi.mock('@/lib/supabase/server', () => ({
  createAdminSupabaseClient: () => makeSupabaseMock((ctx: QueryContext) => {
    const rows = (ctx.payload ?? []) as Record<string, unknown>[];
    saved.push(...rows);
    return { data: rows.map((_, i) => ({ id: `row-${saved.length + i}` })) };
  }),
}));
vi.mock('@/lib/admin/auth', () => ({ requireAdmin: async () => ({ ok: true, adminId: 'admin', adminEmail: 'admin@example.test' }) }));
vi.mock('@/lib/admin/audit', () => ({ recordAdminAction: async () => {} }));
vi.mock('@/lib/log', () => ({ logError: () => {}, logWarn: () => {} }));
vi.mock('next/cache', () => ({ revalidatePath: () => {}, revalidateTag: () => {} }));

const { POST } = await import('./route');
beforeEach(() => { saved.length = 0; });

const job = (n: number, source: string) => ({
  title: `Engineer ${n}`, company: 'Example Co', applyUrl: `https://example.test/jobs/${n}`, source,
});
const save = (jobs: unknown[]) =>
  POST(new NextRequest('https://example.test/api/ats/save', { method: 'POST', body: JSON.stringify({ jobs }) }));

describe('saving imported jobs', () => {
  it('holds AI Discovery listings for review instead of publishing them', async () => {
    const res = await save([job(1, 'ai-discovery'), job(2, 'ai-discovery')]);
    expect(res.status).toBe(200);
    expect(saved).toHaveLength(2);
    expect(saved.every(r => r.is_active === false && r.source === 'ai-discovery')).toBe(true);
  });

  it('keeps listings from real feeds live', async () => {
    await save([job(3, 'greenhouse'), job(4, 'jobspy'), { ...job(5, ''), source: undefined }]);
    expect(saved).toHaveLength(3);
    expect(saved.every(r => r.is_active === true)).toBe(true);
  });
});
