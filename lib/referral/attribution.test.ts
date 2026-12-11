import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/log', () => ({ logError: vi.fn(), logInfo: vi.fn() }));

import { makeSupabaseMock, type QueryContext } from '@/lib/test/supabase-mock';
import { attributeReferral, REFERRAL_ATTRIBUTION_WINDOW_HOURS } from './attribution';

const AGENT = { id: 'agent-1', role: 'agent' };
const USER_ID = 'user-1';
const NOW = Date.now();
const hoursAgo = (h: number) => new Date(NOW - h * 3600_000).toISOString();

type Opts = {
  profile?: Record<string, unknown> | null;
  subscriptions?: number;
  transactions?: number;
};

function setup(opts: Opts = {}) {
  const profile = opts.profile === undefined
    ? { id: USER_ID, created_at: hoursAgo(1), plan: 'free', plan_expires_at: null, referred_by: null }
    : opts.profile;
  const updates: QueryContext[] = [];
  const admin = makeSupabaseMock((ctx) => {
    if (ctx.table === 'profiles' && ctx.payload) {
      updates.push(ctx);
      return { data: { id: USER_ID } };
    }
    if (ctx.table === 'profiles' && ctx.eq.referral_code) return { data: AGENT };
    if (ctx.table === 'profiles' && ctx.eq.id === USER_ID) return { data: profile };
    if (ctx.table === 'subscriptions') return { data: [], count: opts.subscriptions ?? 0 };
    if (ctx.table === 'paystack_transactions') return { data: [], count: opts.transactions ?? 0 };
    return undefined;
  });
  return { admin: admin as any, updates };
}

describe('attributeReferral (R1: only genuinely new accounts)', () => {
  it('exposes a named attribution window of 24 hours', () => {
    expect(REFERRAL_ATTRIBUTION_WINDOW_HOURS).toBe(24);
  });

  it('attributes a brand-new free account with no payment history', async () => {
    const { admin, updates } = setup();
    await expect(attributeReferral(admin, { userId: USER_ID, code: 'ABC123' })).resolves.toEqual({ attributed: true });
    expect(updates).toHaveLength(1);
    expect((updates[0].payload as any).referred_by).toBe(AGENT.id);
  });

  it('refuses an account older than the window', async () => {
    const { admin, updates } = setup({
      profile: { id: USER_ID, created_at: hoursAgo(REFERRAL_ATTRIBUTION_WINDOW_HOURS + 1), plan: 'free', referred_by: null },
    });
    await expect(attributeReferral(admin, { userId: USER_ID, code: 'ABC123' })).resolves.toEqual({ attributed: false });
    expect(updates).toHaveLength(0);
  });

  it('uses the older of profile and auth account creation time', async () => {
    const { admin, updates } = setup();
    await expect(attributeReferral(admin, {
      userId: USER_ID, code: 'ABC123', accountCreatedAt: hoursAgo(24 * 90),
    })).resolves.toEqual({ attributed: false });
    expect(updates).toHaveLength(0);
  });

  it('refuses when the profile cannot be loaded (fail closed)', async () => {
    const { admin, updates } = setup({ profile: null });
    await expect(attributeReferral(admin, { userId: USER_ID, code: 'ABC123' })).resolves.toEqual({ attributed: false });
    expect(updates).toHaveLength(0);
  });

  it.each([
    ['paid plan on the profile', { plan: 'pro' }],
    ['plan expiry on the profile', { plan_expires_at: hoursAgo(-10) }],
  ])('refuses a new account that already has a %s', async (_label, extra) => {
    const { admin, updates } = setup({
      profile: { id: USER_ID, created_at: hoursAgo(1), plan: 'free', referred_by: null, ...extra },
    });
    await expect(attributeReferral(admin, { userId: USER_ID, code: 'ABC123' })).resolves.toEqual({ attributed: false });
    expect(updates).toHaveLength(0);
  });

  it('refuses a new account with a subscription row', async () => {
    const { admin, updates } = setup({ subscriptions: 1 });
    await expect(attributeReferral(admin, { userId: USER_ID, code: 'ABC123' })).resolves.toEqual({ attributed: false });
    expect(updates).toHaveLength(0);
  });

  it('refuses a new account with a recorded Paystack payment', async () => {
    const { admin, updates } = setup({ transactions: 2 });
    await expect(attributeReferral(admin, { userId: USER_ID, code: 'ABC123' })).resolves.toEqual({ attributed: false });
    expect(updates).toHaveLength(0);
  });

  it('refuses when the agent code belongs to the user', async () => {
    const { admin } = setup();
    await expect(attributeReferral(admin, { userId: AGENT.id, code: 'ABC123' })).resolves.toEqual({ attributed: false });
  });
});
