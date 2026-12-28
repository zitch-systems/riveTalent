import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { makeSupabaseMock, type QueryContext, type QueryResolver } from '@/lib/test/supabase-mock';

let user: { id: string } | null;
let memberDb: QueryResolver;
let adminDb: QueryResolver;
vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: async () => {
    const client: any = makeSupabaseMock((ctx) => memberDb(ctx));
    client.auth = { getUser: async () => ({ data: { user } }) };
    return client;
  },
  createAdminSupabaseClient: () => makeSupabaseMock((ctx) => adminDb(ctx)),
}));
vi.mock('@/lib/auth/profile-completion-persist', () => ({ recomputeAndPersistProfileCompletion: async () => {} }));
vi.mock('@vercel/functions', () => ({ waitUntil: () => {} }));
vi.mock('@/lib/log', () => ({ logError: () => {} }));

const { DELETE, GET } = await import('./route');

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const remove = (jobId: string) =>
  DELETE(new NextRequest(`https://example.test/api/saved-jobs?jobId=${encodeURIComponent(jobId)}`, { method: 'DELETE' }));

beforeEach(() => {
  user = { id: 'ada' };
  memberDb = () => ({});
  adminDb = () => ({});
});

describe('GET /api/saved-jobs', () => {
  const job = (over = {}) => ({ title: 'Support Lead', company: 'Acme', is_active: true, flagged: false, expires_at: null, ...over });

  it('returns only the caller’s saves and says which have closed', async () => {
    let asked: QueryContext | undefined;
    adminDb = (ctx) => {
      asked = ctx;
      return { data: [
        { job_id: 'open', jobs: job() },
        { job_id: 'open-until-later', jobs: job({ expires_at: '2099-01-01T00:00:00Z' }) },
        { job_id: 'inactive', jobs: job({ is_active: false, title: 'Support Lead at Acme' }) },
        { job_id: 'flagged', jobs: job({ flagged: true }) },
        { job_id: 'expired', jobs: job({ expires_at: '2020-01-01T00:00:00Z' }) },
      ] };
    };
    const body = await (await GET()).json();
    expect(asked?.eq).toEqual({ user_id: 'ada' });
    expect(body.userId).toBe('ada');
    expect(body.savedJobIds).toHaveLength(5);
    expect(body.closed.map((j: any) => j.id)).toEqual(['inactive', 'flagged', 'expired']);
    // The employer's name is a paid detail.
    expect(JSON.stringify(body.closed)).not.toContain('Acme');
  });

  it('401s when signed out', async () => {
    user = null;
    expect((await GET()).status).toBe(401);
  });

  it('500s, rather than returning an empty list, when the read fails', async () => {
    adminDb = () => ({ error: { message: 'timeout' } });
    expect((await GET()).status).toBe(500);
  });
});

describe('DELETE /api/saved-jobs', () => {
  it('removes several of the caller’s saves at once', async () => {
    let asked: QueryContext | undefined;
    memberDb = (ctx) => { asked = ctx; return { count: 2 }; };
    expect(await (await remove(`${A},${B}`)).json()).toEqual({ saved: false, removed: 2 });
    expect(asked?.eq).toEqual({ user_id: 'ada' });
    expect(asked?.args[asked.steps.indexOf('in')]).toEqual(['job_id', [A, B]]);
  });

  it('refuses anything that is not a list of job ids', async () => {
    expect((await remove(`${A},nope`)).status).toBe(400);
    expect((await remove(Array(101).fill(A).join(','))).status).toBe(400);
  });
});
