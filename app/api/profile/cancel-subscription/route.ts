// app/api/profile/cancel-subscription/route.ts
// User-initiated subscription cancellation.
//
// Behaviour: soft-cancel in our DB so the user keeps access until
// current_period_end, then a cron (or the next webhook) downgrades them to
// 'free'. We also attempt to call Paystack's disable endpoint best-effort
// (code + email_token, looked up from Paystack for legacy rows). If the call
// fails it is logged and we still mark cancelled locally so the user sees
// immediate feedback.
import { NextResponse } from 'next/server';
import { createServerSupabaseClient, createAdminSupabaseClient } from '@/lib/supabase/server';
import { disablePaystackSubscription } from '@/lib/paystack/disable-subscription';
import { logError } from '@/lib/log';

export async function POST() {
  const supabase = await createServerSupabaseClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminSupabaseClient();
  const { data: sub, error: readError } = await admin
    .from('subscriptions')
    .select('plan,billing,status,paystack_subscription_code,paystack_email_token,paystack_customer_code,current_period_end')
    .eq('user_id', user.id)
    .maybeSingle();

  if (readError) {
    logError({ event: 'subscription.cancel.read_failed', user_id: user.id, error: readError.message });
    return NextResponse.json({ error: 'Your subscription was not cancelled. Please try again.' }, { status: 500 });
  }
  if (!sub) {
    return NextResponse.json({ error: 'No active subscription to cancel' }, { status: 404 });
  }
  if (sub.billing === 'daily') {
    return NextResponse.json({ error: 'A Day Pass is a one-time payment. It ends by itself.' }, { status: 400 });
  }
  if (sub.status === 'cancelled') {
    return NextResponse.json({ error: 'Subscription is already cancelled' }, { status: 400 });
  }

  // Try to disable on Paystack (shared with account deletion — see
  // lib/paystack/disable-subscription.ts). Failures are logged there.
  const paystack = await disablePaystackSubscription(sub, { userId: user.id, source: 'user_cancel' });
  const paystackDisabled = paystack.status === 'disabled';

  // Mark cancelled locally regardless of Paystack call outcome. The user
  // keeps Pro access until current_period_end (handled by the existing
  // expire-daily cron). This is the same as Netflix-style cancellation.
  const { error: updateError } = await admin.from('subscriptions')
    .update({ status: 'cancelled', updated_at: new Date().toISOString() })
    .eq('user_id', user.id);
  if (updateError) {
    logError({ event: 'subscription.cancel.update_failed', user_id: user.id, paystack: paystack.status, error: updateError.message });
    return NextResponse.json({ error: 'Your subscription was not cancelled. Please try again.' }, { status: 500 });
  }

  return NextResponse.json({
    success: true,
    paystack_disabled: paystackDisabled,
    access_until: sub.current_period_end,
  });
}
