import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { makeSupabaseMock } from '@/lib/test/supabase-mock';

const PRO = { plan: 'pro', role: 'user', plan_expires_at: null };
let profile: any;
let alerts: any[];
let failing: string | null;
let added: any[];

vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: async () => ({
    ...makeSupabaseMock(({ table, steps, payload }) => {
      if (table === failing) return { data: null, error: { message: 'canceling statement due to timeout' } };
      if (table === 'profiles') return { data: profile, error: null };
      if (steps.includes('insert')) { added.push(payload); return { data: { id: 'new', ...(payload as object) }, error: null }; }
      return { data: alerts, error: null };
    }),
    auth: { getUser: async () => ({ data: { user: { id: 'me', email_confirmed_at: '2026-01-01' } } }) },
  }),
}));

import { GET, POST } from './route';

const post = (body: unknown) => POST(new NextRequest('https://example.test/api/alerts', {
  method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body),
}));
const get = async () => (await GET(new NextRequest('https://example.test/api/alerts'))).json();

beforeEach(() => {
  profile = PRO; alerts = []; failing = null; added = [];
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('GET /api/alerts', () => {
  it.each([
    ['on', {}],
    ['on', { email_prefs: { marketing: false } }],
    ['off', { email_prefs: { job_alerts: false } }],
    ['blocked', { email_bounced_at: '2026-12-01' }],
    ['blocked', { email_complained_at: '2026-12-01', email_prefs: { job_alerts: false } }],
  ])('says the emails are %s for %o', async (emails, extra) => {
    profile = { ...PRO, ...extra };
    expect(await get()).toMatchObject({ emails, canCreate: true });
  });
});

describe('POST /api/alerts', () => {
  it('refuses an alert for the same thing', async () => {
    alerts = [{ category: 'engineering', keywords: 'React, senior' }];
    const same = await post({ category: 'engineering', keywords: 'senior remote react' });
    expect(same.status).toBe(409);
    expect((await same.json()).error).toBe('You already have an alert for this.');
    expect((await post({ category: 'design', keywords: 'React, senior' })).status).toBe(200);
    expect(added).toHaveLength(1);
  });

  it('treats no category and all categories as the same', async () => {
    alerts = [{ category: null, keywords: null }];
    expect((await post({ category: 'all', keywords: '' })).status).toBe(409);
  });

  it('stops at 50', async () => {
    alerts = Array.from({ length: 50 }, (_, i) => ({ category: null, keywords: `word${i}` }));
    expect((await post({ category: 'all', keywords: 'react' })).status).toBe(403);
  });

  it.each(['profiles', 'job_alerts'])('answers 500, not "upgrade", when %s cannot be read', async table => {
    failing = table;
    const res = await post({ category: 'all' });
    expect(res.status).toBe(500);
    expect(added).toEqual([]);
  });

  it('refuses a body that is not JSON or names an unknown category', async () => {
    expect((await post({ category: 'nope' })).status).toBe(400);
    expect((await post('not json')).status).toBe(400);
    expect(added).toEqual([]);
  });
});
