import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { makeSupabaseMock } from '@/lib/test/supabase-mock';

let sent: Array<{ to: string; html: string }>;
let mailWorks: boolean;
let link: { data: unknown; error: unknown };
const audits: unknown[] = [];

vi.mock('@/lib/admin/auth', () => ({
  requireAdmin: async () => ({ ok: true, adminId: 'admin-1', adminEmail: 'admin@example.com' }),
}));
vi.mock('@/lib/admin/audit', () => ({ recordAdminAction: async (a: unknown) => { audits.push(a); } }));
vi.mock('@/lib/log', () => ({ logInfo: () => {}, logWarn: () => {}, logError: () => {} }));
vi.mock('@/lib/rate-limit', () => ({ rateLimit: () => ({ success: true }) }));
vi.mock('@/lib/email/send', () => ({
  sendEmail: async (mail: { to: string; html: string }) => { sent.push(mail); return mailWorks; },
}));
vi.mock('@/lib/supabase/server', () => ({
  createAdminSupabaseClient: () => ({
    ...makeSupabaseMock(() => ({ data: { email: 'ada@example.com' } })),
    auth: { admin: { generateLink: async () => link } },
  }),
}));

const { POST } = await import('./route');
const reset = () => POST(new NextRequest('https://x.test', { method: 'POST' }), {
  params: Promise.resolve({ id: '22222222-2222-4222-8222-222222222222' }),
});

beforeEach(() => {
  sent = []; audits.length = 0; mailWorks = true;
  link = { data: { properties: { hashed_token: 'abc123' } }, error: null };
});

describe('admin password reset', () => {
  it('emails a link the callback can turn into a session', async () => {
    expect((await reset()).status).toBe(200);
    expect(sent[0].to).toBe('ada@example.com');
    expect(sent[0].html).toContain('/auth/callback?token_hash=abc123&amp;type=recovery&amp;next=%2Freset-password"');
    expect(audits).toHaveLength(1);
  });

  it.each([
    ['no link could be made', () => { link = { data: { properties: null }, error: { message: 'rate limit' } }; }],
    ['the email was not accepted', () => { mailWorks = false; }],
  ])('says so when %s', async (_, arrange) => {
    arrange();
    expect((await reset()).status).toBe(500);
    expect(audits).toEqual([]);
  });
});
