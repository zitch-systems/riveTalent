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
