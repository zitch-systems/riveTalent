import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeSupabaseMock, type QueryContext, type QueryResolver } from '@/lib/test/supabase-mock';
import { endPaidTime, givePaidTime } from './paid-time';

const USER = 'member';
const NOW = '2026-12-28T12:00:00.000Z';
const notThere = { error: { code: 'PGRST202', message: 'Could not find the function' } };
let calls: QueryContext[];
const db = (resolver: QueryResolver, rpc: () => { data?: unknown; error?: unknown } = () => notThere) =>
  makeSupabaseMock((ctx) => { calls.push(ctx); return resolver(ctx); }, rpc) as any;
const writes = (table: string) => calls.filter(c => c.table === table && c.payload).map(c => c.payload as any);

/** A database without migration v80, holding one member. */
function member(profile: object, sub: object | null = null, subError?: object) {
  return db((ctx) => {
    if (ctx.payload) return ctx.table === 'subscriptions' && subError ? { error: subError } : { data: [{ id: USER }] };
    return { data: ctx.table === 'profiles' ? { role: 'user', plan: 'free', plan_expires_at: null, ...profile } : sub };
  });
}

beforeEach(() => { calls = []; vi.useFakeTimers({ now: new Date(NOW) }); });
afterEach(() => vi.useRealTimers());

describe('givePaidTime', () => {
  it('leaves it to the database function when there is one', async () => {
    const given = { plan: 'pro', billing: 'monthly', expires_at: '2027-01-28T12:00:00Z' };
    expect(await givePaidTime(db(() => ({}), () => ({ data: given })), USER, 'pro')).toEqual(given);
    expect(calls).toEqual([]);
  });

  it('does not write anything itself when that function fails', async () => {
    await expect(givePaidTime(db(() => ({}), () => ({ error: { code: '57014', message: 'timeout' } })), USER, 'pro')).rejects.toThrow('timeout');
    expect(calls).toEqual([]);
  });

  it('starts today for a member with no time left', async () => {
    await givePaidTime(member({ plan: 'pro', plan_expires_at: '2026-10-01T00:00:00Z' }), USER, 'pro');
    expect(writes('profiles')).toEqual([expect.objectContaining({ plan: 'pro', plan_expires_at: '2027-01-28T12:00:00.000Z' })]);
    expect(writes('subscriptions')).toEqual([expect.objectContaining({
      user_id: USER, plan: 'pro', billing: 'monthly', status: 'active',
      current_period_start: NOW, current_period_end: '2027-01-28T12:00:00.000Z',
    })]);
  });

  it('adds to the time a member still has, and keeps their Paystack reference', async () => {
    const sub = { billing: 'monthly', current_period_start: '2026-12-20T00:00:00Z', paystack_reference: 'ps_1' };
    await givePaidTime(member({ plan: 'pro', plan_expires_at: '2027-01-20T00:00:00Z' }, sub), USER, 'pro_annual');
    expect(writes('profiles')[0]).toMatchObject({ plan: 'pro', plan_expires_at: '2028-01-20T00:00:00.000Z' });
    expect(writes('subscriptions')[0]).toMatchObject({
      billing: 'annually', paystack_reference: 'ps_1', current_period_start: '2026-12-20T00:00:00Z',
    });
  });

  it('adds a Day Pass to an active Pro plan as a day of Pro', async () => {
    const given = await givePaidTime(member({ plan: 'pro', plan_expires_at: '2027-06-01T00:00:00Z' }, { billing: 'annually' }), USER, 'daily');
    expect(given).toMatchObject({ plan: 'pro', billing: 'annually', expires_at: '2027-06-02T00:00:00.000Z', extended_existing: true });
  });

  it('stops when a payment changed the plan in between', async () => {
    const client = db((ctx) => ctx.payload ? { data: [] } : { data: ctx.table === 'profiles' ? { role: 'user', plan: 'free', plan_expires_at: null } : null });
    await expect(givePaidTime(client, USER, 'pro')).rejects.toThrow('same time');
    expect(writes('subscriptions')).toEqual([]);
  });

  it('puts the profile back when the subscription can’t be saved', async () => {
    await expect(givePaidTime(member({}, null, { message: 'down' }), USER, 'pro')).rejects.toThrow('down');
    expect(writes('profiles')[1]).toEqual({ plan: 'free', plan_expires_at: null });
  });

  it('refuses admins and unknown users', async () => {
    await expect(givePaidTime(member({ role: 'admin' }), USER, 'pro')).rejects.toThrow('admin');
    await expect(givePaidTime(db(() => ({ data: null })), USER, 'pro')).rejects.toThrow('not found');
    expect(calls.filter(c => c.payload)).toEqual([]);
  });
});

describe('endPaidTime', () => {
  it('drops the time left and closes the subscription, but never for an admin', async () => {
    const client = db((ctx) => ctx.table === 'profiles' ? { data: [{ id: 'a' }] } : {});
    expect(await endPaidTime(client, ['a', 'an-admin'])).toBe(1);
    const [profiles, subs] = calls;
    expect(profiles.payload).toMatchObject({ plan: 'free', plan_expires_at: null });
    expect(profiles.args[profiles.steps.indexOf('neq')]).toEqual(['role', 'admin']);
    expect(subs.payload).toMatchObject({ status: 'expired', current_period_end: NOW });
    expect(subs.args[subs.steps.indexOf('in')]).toEqual(['user_id', ['a']]);
  });

  it('throws when the database does', async () => {
    await expect(endPaidTime(db(() => ({ error: { message: 'down' } })), ['a'])).rejects.toThrow('down');
  });
});
