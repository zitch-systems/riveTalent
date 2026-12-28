import { afterEach, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from './route';

const { read } = vi.hoisted(() => ({ read: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: 'test', email_confirmed_at: '2026-01-01' } } }) },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: read }) }) }),
  }),
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  read.mockReset();
});

it.each(['profile', 'billing'])('does not start a charge when the %s read fails', async (step) => {
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://example.test');
  const gateway = vi.fn();
  vi.stubGlobal('fetch', gateway);
  if (step === 'billing') read.mockResolvedValueOnce({ data: { plan: 'pro', role: 'user' } });
  read.mockResolvedValueOnce({ error: { message: 'read failed' }, data: null });
  const response = await POST(new NextRequest('https://example.test/api/paystack/initialize', {
    method: 'POST', body: JSON.stringify({ plan: 'pro_annual' }),
  }));
  expect(response.status).toBe(503);
  expect(gateway).not.toHaveBeenCalled();
});

it('lets a Pro member with no billing record upgrade to the annual plan', async () => {
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://example.test');
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({
    status: true, data: { authorization_url: 'https://checkout.paystack.com/x', reference: 'r' },
  })));
  read.mockResolvedValueOnce({ data: { plan: 'pro', role: 'user', plan_expires_at: null } }).mockResolvedValueOnce({ data: null });
  const response = await POST(new NextRequest('https://example.test/api/paystack/initialize', {
    method: 'POST', body: JSON.stringify({ plan: 'pro_annual' }),
  }));
  expect(response.status).toBe(200);
});

it('does not take money from a suspended member', async () => {
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://example.test');
  const gateway = vi.fn();
  vi.stubGlobal('fetch', gateway);
  read.mockResolvedValueOnce({ data: { plan: 'free', role: 'user', suspended: true } });
  const response = await POST(new NextRequest('https://example.test/api/paystack/initialize', {
    method: 'POST', body: JSON.stringify({ plan: 'pro' }),
  }));
  expect(response.status).toBe(403);
  expect(gateway).not.toHaveBeenCalled();
});
