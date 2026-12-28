// W2 (audit 2026-12-11): free-text search must not match on the employer
// name for callers who can't see it, or `?q=<employer>` unmasks "Hidden
// Company" jobs one query at a time.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { makeSupabaseMock } from '@/lib/test/supabase-mock';

let plan = 'anon';
let rpcCalls: string[] = [];
let ftsTotal = 0;
let filters: string[] = [];
let answer: { data?: unknown; count?: number; error?: unknown } = {};

vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: async () => ({}),
  createAdminSupabaseClient: () => makeSupabaseMock(
    ctx => {
      filters = ctx.args.filter((_, i) => ctx.steps[i] === 'or').map(args => String(args[0]));
      return answer;
    },
    (name) => {
      rpcCalls.push(name);
      if (name.endsWith('_count')) return { data: name.includes('trgm') ? 0 : ftsTotal };
      return { data: [] };
    },
  ),
}));
vi.mock('@/lib/auth/requester-plan', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/auth/requester-plan')>(),
  getRequesterPlan: async () => plan,
}));
vi.mock('@/lib/auth/bearer-requester-plan', () => ({ getBearerRequesterPlan: async () => null }));
vi.mock('@/lib/rate-limit', () => ({ rateLimit: () => ({ success: true }), getIP: () => 'test' }));
vi.mock('@/lib/admin/auth', () => ({ requireAdmin: async () => ({ ok: false }) }));
vi.mock('@/lib/admin/audit', () => ({ recordAdminAction: async () => {} }));
vi.mock('@/lib/log', () => ({ logError: () => {}, logWarn: () => {} }));
vi.mock('next/cache', () => ({ revalidatePath: () => {}, revalidateTag: () => {} }));

const { GET } = await import('./route');

beforeEach(() => { rpcCalls = []; ftsTotal = 0; filters = []; answer = { data: [], count: 0 }; });

describe('free-text search employer masking (W2)', () => {
  it.each(['anon', 'free', 'daily'])('routes %s callers to the company-free search RPCs, including the typo fallback', async p => {
    plan = p;
    const res = await GET(new NextRequest('https://example.test/api/jobs?q=acmecorp'));
    expect(res.status).toBe(200);
    expect(rpcCalls.sort()).toEqual([
      'search_jobs_public', 'search_jobs_public_count',
      'search_jobs_trgm_public', 'search_jobs_trgm_public_count',
    ]);
  });

  it.each(['pro', 'admin'])('keeps company matching for %s callers who can see the employer', async p => {
    plan = p;
    const res = await GET(new NextRequest('https://example.test/api/jobs?q=acmecorp'));
    expect(res.status).toBe(200);
    expect(rpcCalls.sort()).toEqual([
      'search_jobs', 'search_jobs_count',
      'search_jobs_trgm', 'search_jobs_trgm_count',
    ]);
  });

  it('skips the typo fallback when strict search finds rows', async () => {
    plan = 'free';
    ftsTotal = 3;
    await GET(new NextRequest('https://example.test/api/jobs?q=engineer'));
    expect(rpcCalls.sort()).toEqual(['search_jobs_public', 'search_jobs_public_count']);
  });
});

describe('text search together with a workplace filter', () => {
  const job = (id: string, title: string, company: string) => ({ id, title, company, is_active: true });
  const search = async (query: string) =>
    (await GET(new NextRequest(`https://example.test/api/jobs?${query}`))).json();

  it.each(['anon', 'free', 'daily'])('does not match on the employer for %s callers', async p => {
    plan = p;
    // The database lets these titles through: the first names the employer itself.
    answer = { data: [job('1', 'Acmecorp Engineer', 'Acmecorp'), job('2', 'Acmecorp Integrations Lead', 'Other')], count: 2 };
    const body = await search('q=acmecorp&workplace=remote');
    expect(filters).toContain('company.not.wfts(english)."acmecorp",title.wfts(english)."acmecorp"');
    expect(body.jobs.map((j: { id: string }) => j.id)).toEqual(['2']);
    expect(body.total).toBe(1);
  });

  it.each(['pro', 'admin'])('matches on the employer for %s callers', async p => {
    plan = p;
    answer = { data: [job('1', 'Acmecorp Engineer', 'Acmecorp')], count: 1 };
    const body = await search('q=acmecorp&workplace=remote');
    expect(filters.some(f => f.includes('company'))).toBe(false);
    expect(body.total).toBe(1);
  });
});

describe('a page past the last one', () => {
  it('is an empty page with the real total, not an error', async () => {
    plan = 'anon';
    answer = { error: { code: 'PGRST103', message: 'Requested range not satisfiable', details: 'An offset of 1200 was requested, but there are only 30 rows.' } };
    const res = await GET(new NextRequest('https://example.test/api/jobs?page=101'));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ jobs: [], total: 30, page: 101, pages: 3 });
  });
});
