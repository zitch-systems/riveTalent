// lib/paystack/disable-subscription.ts
// Stop a legacy Paystack recurring subscription (POST /subscription/disable).
// Shared by user cancellation and every account-deletion path (audit W3):
// deleting an account must not leave Paystack billing a card for a user who
// no longer exists. Checkout now creates one-time charges only, so most rows
// have no subscription code and this is a no-op.
//
// Never throws. Every failure is logged at error level with the subscription
// code (never the email token) so ops can disable it by hand in the dashboard.
import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchActiveSubscriptionForCustomer } from '@/lib/paystack/subscription';
import { logError, logInfo } from '@/lib/log';

export interface PaystackSubscriptionRef {
  paystack_subscription_code?: string | null;
  paystack_email_token?: string | null;
  paystack_customer_code?: string | null;
}

export type DisableOutcome =
  | { status: 'disabled' }
  | { status: 'not_applicable' }
  | { status: 'failed'; reason: string };

export async function disablePaystackSubscription(
  sub: PaystackSubscriptionRef | null | undefined,
  ctx: { userId: string; source: string },
): Promise<DisableOutcome> {
  const code = sub?.paystack_subscription_code;
  if (!code) return { status: 'not_applicable' };

  const fail = (reason: string, error?: string): DisableOutcome => {
    logError({
      event: 'paystack.subscription_disable_failed', reason, source: ctx.source,
      user_id: ctx.userId, subscription_code: code, ...(error ? { error } : {}),
    });
    return { status: 'failed', reason };
  };

  // Read per call (not at import) so a missing key is reported, not hidden.
  const apiKey = process.env.PAYSTACK_SECRET_KEY ?? '';
  if (!apiKey) return fail('not_configured');

  // Path A: email_token persisted at fulfilment. Path B: legacy rows — look
  // the token up from Paystack by customer.
  let token: string | null = sub?.paystack_email_token ?? null;
  if (!token && sub?.paystack_customer_code) {
    const lookup = await fetchActiveSubscriptionForCustomer(sub.paystack_customer_code);
    token = lookup?.email_token ?? null;
  }
  if (!token) return fail('missing_email_token');

  try {
    const res = await fetch('https://api.paystack.co/subscription/disable', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, token }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return fail(`http_${res.status}`);
  } catch (err) {
    return fail('request_failed', (err as Error)?.message ?? String(err));
  }
  logInfo({ event: 'paystack.subscription_disabled', source: ctx.source, user_id: ctx.userId, subscription_code: code });
  return { status: 'disabled' };
}

/** Look up the user's subscription row and disable it on Paystack. */
export async function disablePaystackSubscriptionForUser(
  db: Pick<SupabaseClient, 'from'>,
  userId: string,
  source: string,
): Promise<DisableOutcome> {
  try {
    const { data, error } = await db.from('subscriptions')
      .select('paystack_subscription_code, paystack_email_token, paystack_customer_code')
      .eq('user_id', userId)
      .maybeSingle();
    if (error) {
      logError({ event: 'paystack.subscription_disable_failed', reason: 'lookup_failed', source, user_id: userId, error: error.message });
      return { status: 'failed', reason: 'lookup_failed' };
    }
    return await disablePaystackSubscription(data, { userId, source });
  } catch (err) {
    logError({ event: 'paystack.subscription_disable_failed', reason: 'exception', source, user_id: userId, error: (err as Error)?.message ?? String(err) });
    return { status: 'failed', reason: 'exception' };
  }
}
