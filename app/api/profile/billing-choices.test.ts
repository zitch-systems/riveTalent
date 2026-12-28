// Cancelling a plan and changing email choices must never claim to have worked
// when the database didn't answer, and must never overwrite what it couldn't read.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { makeSupabaseMock, type QueryContext, type QueryResolver } from '@/lib/test/supabase-mock';

let read: QueryResolver;
let write: QueryResolver;
const writes: QueryContext[] = [];
const client = () => Object.assign(
  makeSupabaseMock((ctx) => {
    if (!ctx.payload) return read(ctx);
    writes.push(ctx);
    return write(ctx);
  }),
  { auth: { getUser: async () => ({ data: { user: { id: 'ada' } }, error: null }) } },
);
vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: async () => client(),
  createAdminSupabaseClient: () => client(),
}));
vi.mock('@/lib/paystack/disable-subscription', () => ({ disablePaystackSubscription: async () => ({ status: 'not_applicable' }) }));
vi.mock('@/lib/log', () => ({ logError: () => {} }));

const cancel = await import('./cancel-subscription/route');
const prefs = await import('./email-prefs/route');
const change = (body: object) =>
  prefs.PATCH(new NextRequest('https://x.test', { method: 'PATCH', body: JSON.stringify(body) }));
const down = () => ({ error: { message: 'timeout' } });

beforeEach(() => {
  writes.length = 0;
  read = () => ({ data: { status: 'active', plan: 'pro', current_period_end: '2027-01-01', email_prefs: { marketing: false } } });
  write = () => ({});
});

describe('cancelling a plan', () => {
  it('keeps access until the paid period ends', async () => {
    const res = await cancel.POST();
    expect(await res.json()).toMatchObject({ success: true, access_until: '2027-01-01' });
    expect(writes[0].payload).toMatchObject({ status: 'cancelled' });
  });

  it('says it was not cancelled when the plan can’t be read or saved', async () => {
    write = down;
    expect((await cancel.POST()).status).toBe(500);
    read = down;
    const res = await cancel.POST();
    expect(res.status).toBe(500);
    expect((await res.json()).error).toMatch(/was not cancelled/);
  });
});

it('has nothing to cancel on a Day Pass, which ends by itself', async () => {
  read = () => ({ data: { status: 'active', plan: 'daily', billing: 'daily', current_period_end: '2027-01-01' } });
  expect((await cancel.POST()).status).toBe(400);
  expect(writes).toEqual([]);
});

describe('email choices', () => {
  it('changes only the one that was touched', async () => {
    const res = await change({ job_alerts: false });
    expect((await res.json()).prefs).toMatchObject({ marketing: false, job_alerts: false, billing: true });
  });

  it('writes nothing when the current choices can’t be read', async () => {
    read = down;
    expect((await prefs.GET()).status).toBe(500);
    expect((await change({ job_alerts: false })).status).toBe(500);
    expect(writes).toEqual([]);
  });
});
