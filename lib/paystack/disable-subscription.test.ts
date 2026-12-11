import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const logs: Array<{ level: string; entry: Record<string, unknown> }> = [];
let lookup: unknown = null;
vi.mock('@/lib/log', () => ({
  logInfo: (entry: Record<string, unknown>) => logs.push({ level: 'info', entry }),
  logWarn: (entry: Record<string, unknown>) => logs.push({ level: 'warn', entry }),
  logError: (entry: Record<string, unknown>) => logs.push({ level: 'error', entry }),
}));
vi.mock('@/lib/paystack/subscription', () => ({ fetchActiveSubscriptionForCustomer: async () => lookup }));

const { disablePaystackSubscription, disablePaystackSubscriptionForUser } = await import('./disable-subscription');
const ctx = { userId: 'user-1', source: 'test' };
const errors = () => logs.filter(l => l.level === 'error');
const FAKE_KEY = 'test-key-not-real';

beforeEach(() => {
  logs.length = 0; lookup = null;
  process.env.PAYSTACK_SECRET_KEY = FAKE_KEY;
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('disablePaystackSubscription', () => {
  it('posts code + token to /subscription/disable', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal('fetch', fetchMock);
    const result = await disablePaystackSubscription(
      { paystack_subscription_code: 'SUB_1', paystack_email_token: 'TOK_1' }, ctx);
    expect(result).toEqual({ status: 'disabled' });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.paystack.co/subscription/disable');
    expect(JSON.parse(init.body)).toEqual({ code: 'SUB_1', token: 'TOK_1' });
    expect(init.headers.Authorization).toBe(`Bearer ${FAKE_KEY}`);
  });

  it('looks the token up by customer for legacy rows', async () => {
    lookup = { subscription_code: 'SUB_2', email_token: 'TOK_LOOKUP' };
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal('fetch', fetchMock);
    await disablePaystackSubscription({ paystack_subscription_code: 'SUB_2', paystack_customer_code: 'CUS_2' }, ctx);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).token).toBe('TOK_LOOKUP');
  });

  it('is a quiet no-op for one-time charges with no recurring subscription', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect(await disablePaystackSubscription({ paystack_subscription_code: null }, ctx)).toEqual({ status: 'not_applicable' });
    expect(await disablePaystackSubscription(null, ctx)).toEqual({ status: 'not_applicable' });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(errors()).toHaveLength(0);
  });

  it.each([
    ['HTTP error', () => vi.fn().mockResolvedValue({ ok: false, status: 400 }), 'http_400'],
    ['network error', () => vi.fn().mockRejectedValue(new Error('timeout')), 'request_failed'],
  ])('logs (never throws) on %s', async (_label, makeFetch, reason) => {
    vi.stubGlobal('fetch', makeFetch());
    const result = await disablePaystackSubscription(
      { paystack_subscription_code: 'SUB_3', paystack_email_token: 'TOK_3' }, ctx);
    expect(result).toEqual({ status: 'failed', reason });
    expect(errors()).toEqual([{ level: 'error', entry: expect.objectContaining({
      event: 'paystack.subscription_disable_failed', reason, user_id: 'user-1', subscription_code: 'SUB_3',
    }) }]);
    expect(JSON.stringify(logs)).not.toMatch(/TOK_3/);
  });

  it('logs a missing token or API key as a failure, not silently', async () => {
    expect(await disablePaystackSubscription({ paystack_subscription_code: 'SUB_4' }, ctx))
      .toEqual({ status: 'failed', reason: 'missing_email_token' });
    delete process.env.PAYSTACK_SECRET_KEY;
    expect(await disablePaystackSubscription({ paystack_subscription_code: 'SUB_4', paystack_email_token: 'T' }, ctx))
      .toEqual({ status: 'failed', reason: 'not_configured' });
    expect(errors()).toHaveLength(2);
  });
});

describe('disablePaystackSubscriptionForUser', () => {
  it('reads the subscription row and disables it', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200 }));
    const maybeSingle = vi.fn().mockResolvedValue({
      data: { paystack_subscription_code: 'SUB_5', paystack_email_token: 'TOK_5' }, error: null,
    });
    const eq = vi.fn(() => ({ maybeSingle }));
    const db = { from: vi.fn(() => ({ select: vi.fn(() => ({ eq })) })) };
    expect(await disablePaystackSubscriptionForUser(db as any, 'user-5', 'test')).toEqual({ status: 'disabled' });
    expect(eq).toHaveBeenCalledWith('user_id', 'user-5');
  });

  it('reports a lookup failure instead of throwing', async () => {
    const db = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: { message: 'down' } }) }) }) }) };
    expect(await disablePaystackSubscriptionForUser(db as any, 'user-6', 'test')).toEqual({ status: 'failed', reason: 'lookup_failed' });
    expect(errors()).toHaveLength(1);
  });
});
