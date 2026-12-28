// POST /api/ai/interview-prep — audit 2026-12-11 W4: suspended users are refused,
// and an invalid body is rejected BEFORE the daily quota is spent. The real
// (in-memory) rate limiter runs, so quota consumption is observable.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { makeSupabaseMock } from '@/lib/test/supabase-mock';

let userSeq = 0;
let user: Record<string, unknown>;
let profile: Record<string, unknown> | null;
const complete = vi.fn(async (_opts?: unknown) => JSON.stringify({ role: 'Backend' }));

vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: async () => {
    const client: any = makeSupabaseMock((ctx) => (ctx.table === 'profiles' ? { data: profile } : {}));
    client.auth.getUser = async () => ({ data: { user }, error: null });
    return client;
  },
}));
vi.mock('@/lib/ai/provider', () => ({ complete: (opts: unknown) => complete(opts) }));
vi.mock('@/lib/log', () => ({ logError: () => {}, logWarn: () => {}, logInfo: () => {} }));

const { POST } = await import('./route');


const post = (body: unknown, ip: string) => new NextRequest('https://example.test/api/ai/interview-prep', {
  method: 'POST',
  headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
  body: typeof body === 'string' ? body : JSON.stringify(body),
});

beforeEach(() => {
  userSeq += 1;
  user = { id: `user-${userSeq}`, email_confirmed_at: '2026-01-01T00:00:00Z' };
  profile = { plan: 'free', role: 'user', plan_expires_at: null, suspended: false };
  complete.mockClear();
});

describe('POST /api/ai/interview-prep', () => {
  it('a 400 for a missing role does not burn a free user’s single daily prep', async () => {
    const ip = `10.0.0.${userSeq}`;
    const bad = await POST(post({ role: 'x' }, ip));
    expect(bad.status).toBe(400);
    const good = await POST(post({ role: 'Backend Engineer', level: 'senior' }, ip));
    expect(good.status).toBe(200);
    expect(complete).toHaveBeenCalledTimes(1);
  });

  it('a malformed JSON body is a 400 and does not burn quota either', async () => {
    const ip = `10.0.1.${userSeq}`;
    expect((await POST(post('{not json', ip))).status).toBe(400);
    expect((await POST(post({ role: 'Backend Engineer' }, ip))).status).toBe(200);
  });

  it('gives the daily prep back when the AI call fails or answers nonsense', async () => {
    const ip = `10.0.4.${userSeq}`;
    complete.mockRejectedValueOnce(new Error('Anthropic API returned 404.'));
    expect((await POST(post({ role: 'Backend Engineer' }, ip))).status).toBe(500);
    complete.mockResolvedValueOnce('Sorry, I cannot');
    expect((await POST(post({ role: 'Backend Engineer' }, ip))).status).toBe(502);
    expect((await POST(post({ role: 'Backend Engineer' }, ip))).status).toBe(200);
    expect((await POST(post({ role: 'Backend Engineer' }, ip))).status).toBe(429);
  });

  it('still enforces the free daily limit on valid requests', async () => {
    const ip = `10.0.2.${userSeq}`;
    expect((await POST(post({ role: 'Backend Engineer' }, ip))).status).toBe(200);
    expect((await POST(post({ role: 'Backend Engineer' }, ip))).status).toBe(429);
  });

  it('403s a suspended user without calling the AI provider', async () => {
    profile = { plan: 'pro', role: 'user', plan_expires_at: '2099-01-01T00:00:00Z', suspended: true };
    const res = await POST(post({ role: 'Backend Engineer' }, `10.0.3.${userSeq}`));
    expect(res.status).toBe(403);
    expect((await res.json()).error).toMatch(/suspended/i);
    expect(complete).not.toHaveBeenCalled();
  });
});
