import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { makeSupabaseMock, type QueryContext } from '@/lib/test/supabase-mock';
import { unsubscribeToken } from '@/lib/email/unsubscribe';

const { writes } = vi.hoisted(() => ({ writes: [] as unknown[] }));
vi.mock('@/lib/supabase/server', () => ({
  createAdminSupabaseClient: () => makeSupabaseMock((ctx: QueryContext) => {
    if (ctx.steps.includes('update')) { writes.push(ctx.payload); return { data: null }; }
    return { data: { email_prefs: { marketing: true, job_alerts: true } } };
  }),
}));

import { GET, POST } from './route';

const USER = '3f7c1e9a-0000-4000-8000-000000000001';
const link = (token?: string) => {
  const s = token ?? unsubscribeToken(USER, 'job_alerts')!;
  return `https://www.rivetalent.com/api/email/unsubscribe?${new URLSearchParams({ u: USER, t: 'job_alerts', s })}`;
};
const post = (body?: string) => new NextRequest(link(), {
  method: 'POST', body, headers: body ? { 'content-type': 'application/x-www-form-urlencoded' } : {},
});

beforeEach(() => {
  vi.stubEnv('EMAIL_UNSUBSCRIBE_SECRET', 'test-secret-value');
  writes.length = 0;
});

describe('unsubscribe link', () => {
  it('only asks when it is opened, because mail scanners open every link', async () => {
    const res = await GET(new NextRequest(link()));
    const html = await res.text();
    expect(res.status).toBe(200);
    expect(html).toContain('Stop job alert emails?');
    expect(html).toContain('<form method="post"');
    expect(writes).toEqual([]);
  });

  it('unsubscribes from that topic alone when the button is pressed', async () => {
    const res = await POST(post('confirm=1'));
    expect(res.headers.get('content-type')).toContain('text/html');
    expect(await res.text()).toContain('You’re unsubscribed');
    expect(writes).toEqual([expect.objectContaining({ email_prefs: { marketing: true, job_alerts: false } })]);
  });

  it.each([['the one-click body', 'List-Unsubscribe=One-Click'], ['no body', undefined]])(
    'answers a mail provider that posts %s', async (_name, body) => {
      const res = await POST(post(body));
      expect(await res.json()).toEqual({ success: true, topic: 'job_alerts' });
      expect(writes).toHaveLength(1);
    });

  it('refuses a link that was tampered with', async () => {
    const bad = link('not-the-signature');
    expect((await GET(new NextRequest(bad))).status).toBe(400);
    expect((await POST(new NextRequest(bad, { method: 'POST' }))).status).toBe(400);
    expect(writes).toEqual([]);
  });
});
