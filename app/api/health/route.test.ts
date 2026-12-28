import { beforeEach, expect, it, vi } from 'vitest';
import { makeSupabaseMock } from '@/lib/test/supabase-mock';

let answer: any;
vi.mock('@/lib/supabase/server', () => ({ createAdminSupabaseClient: () => makeSupabaseMock(() => answer) }));
import { GET } from './route';

beforeEach(() => { vi.spyOn(console, 'error').mockImplementation(() => {}); });

it.each([
  [200, { data: [{ id: 'a' }], error: null }],
  [503, { data: [], error: null }],
  [503, { data: null, error: { message: 'secret detail' } }],
])('answers %i for %o', async (status, given) => {
  answer = given;
  const res = await GET();
  expect(res.status).toBe(status);
  expect(res.headers.get('cache-control')).toBe('no-store');
  expect(await res.json()).toEqual({ ok: status === 200 });
});
