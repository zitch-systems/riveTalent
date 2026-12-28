import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { makeSupabaseMock } from '@/lib/test/supabase-mock';

interface Person { id: string; email: string; email_prefs: { marketing?: boolean } | null }
let people: Person[];
let unconfirmed: Set<string>;
let sent: Array<{ to: string; html: string }>;
let refuse: Set<string>;
const audits: any[] = [];

vi.mock('@/lib/admin/auth', () => ({ requireAdmin: async () => ({ ok: true, adminId: 'admin', adminEmail: 'admin@example.com' }) }));
vi.mock('@/lib/admin/audit', () => ({ recordAdminAction: async (a: unknown) => { audits.push(a); } }));
vi.mock('@/lib/log', () => ({ logError: () => {}, logInfo: () => {}, logWarn: () => {} }));
vi.mock('@/lib/email/unsubscribe', () => ({
  unsubscribeUrl: (id: string) => `https://x.test/unsubscribe/${id}`,
  unsubscribeHeaders: () => ({}),
}));
vi.mock('@/lib/email/send', () => {
  const accept = (m: { to: string; html: string }) => { sent.push(m); return !refuse.has(m.to); };
  return { sendEmail: async (m: any) => accept(m), sendEmails: async (list: any[]) => list.map(accept) };
});
vi.mock('@/lib/supabase/server', () => ({
  createAdminSupabaseClient: () => ({
    ...makeSupabaseMock((ctx) => {
      const [from, to] = ctx.args[ctx.steps.indexOf('range')] as [number, number];
      return { data: people.slice(from, to + 1) };
    }),
    auth: { admin: { listUsers: async ({ page, perPage }: { page: number; perPage: number }) => ({
      data: { users: people.slice((page - 1) * perPage, page * perPage)
        .map(p => ({ id: p.id, email_confirmed_at: unconfirmed.has(p.id) ? null : '2026-01-01' })) },
      error: null,
    }) } },
  }),
}));

const { POST } = await import('./route');
const send = async (body: object = {}) => (await POST(new NextRequest('https://x.test', {
  method: 'POST', body: JSON.stringify({ subject: 'News', html: '<p>Hello</p>', ...body }),
}))).json();
const crowd = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `u${i}`, email: `u${i}@example.com`, email_prefs: null }));

beforeEach(() => { people = []; unconfirmed = new Set(); refuse = new Set(); sent = []; audits.length = 0; });

describe('broadcast', () => {
  it('leaves out people who opted out and addresses nobody confirmed', async () => {
    people = [...crowd(3), { id: 'out', email: 'out@example.com', email_prefs: { marketing: false } }];
    unconfirmed = new Set(['u1']);
    expect(await send()).toMatchObject({ audience_count: 2, sent: 2, opted_out: 1, left_out: 0 });
    expect(sent.map(m => m.to)).toEqual(['u0@example.com', 'u2@example.com']);
    sent = [];
    expect(await send({ onlyConfirmed: false })).toMatchObject({ sent: 3 });
  });

  it('reads past the first 1,000 people, and says how many the cap left out', async () => {
    people = crowd(2300);
    expect(await send()).toMatchObject({ audience_count: 2000, sent: 2000, left_out: 300 });
  });

  it('reports and records who did not get it', async () => {
    people = crowd(3);
    refuse = new Set(['u1@example.com']);
    expect(await send()).toMatchObject({ sent: 2, failed: 1 });
    expect(audits[0].metadata).toMatchObject({ failed_ids: ['u1'] });
  });

  it('gives every copy, the test one too, its own unsubscribe link and the current name', async () => {
    people = crowd(1);
    await send();
    await send({ testTo: 'admin@example.com' });
    expect(sent.map(m => m.html.match(/unsubscribe\/\w+/)?.[0])).toEqual(['unsubscribe/u0', 'unsubscribe/admin']);
    for (const m of sent) expect(m.html).toContain('RiveTalent AI account');
  });
});
