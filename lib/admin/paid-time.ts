// lib/admin/paid-time.ts — giving and ending paid time from the admin console.
//
// A plan name alone means nothing: access also depends on
// profiles.plan_expires_at and on the subscriptions row. Everything an admin
// does to a plan goes through here, so the three always agree.
import type { createAdminSupabaseClient } from '@/lib/supabase/server';
import { getBilling, getPlanExpiry, getPlanTier, PLAN_AMOUNTS_KOBO, type PaymentPlan } from '@/lib/paystack/plans';

type Db = ReturnType<typeof createAdminSupabaseClient>;

export interface PaidTime {
  plan: string;
  billing: string;
  expires_at: string;
  previous_plan: string | null;
  previous_expires_at: string | null;
  extended_existing: boolean;
}

/**
 * Give a member a Day Pass, a month or a year of Pro. The time is added to
 * whatever they still have, and a Day Pass given to a Pro member is added as
 * Pro. Throws when nothing was recorded.
 */
export async function givePaidTime(db: Db, userId: string, selection: PaymentPlan): Promise<PaidTime> {
  const { data, error } = await db.rpc('admin_restore_entitlement', { p_user_id: userId, p_selection: selection });
  if (error?.code === 'PGRST202') return giveInSteps(db, userId, selection);
  if (error || !data?.expires_at) throw new Error(error?.message ?? 'invalid result');
  return data as PaidTime;
}

// The same rules for a database without migration v80, which adds the function
// above. Delete this once v80 is applied everywhere.
async function giveInSteps(db: Db, userId: string, selection: PaymentPlan): Promise<PaidTime> {
  const [profileRes, subRes] = await Promise.all([
    db.from('profiles').select('role, plan, plan_expires_at').eq('id', userId).maybeSingle(),
    db.from('subscriptions').select('billing, current_period_start, paystack_reference').eq('user_id', userId).maybeSingle(),
  ]);
  if (profileRes.error || subRes.error) throw new Error((profileRes.error ?? subRes.error)!.message);
  const before = profileRes.data;
  if (!before) throw new Error('User not found');
  if (before.role === 'admin' || before.plan === 'admin') throw new Error('Cannot restore subscription for an admin');

  const now = new Date();
  const active = ['daily', 'pro'].includes(before.plan) && !!before.plan_expires_at && new Date(before.plan_expires_at) > now;
  const addToPro = active && before.plan === 'pro' && selection === 'daily';
  const oldBilling = subRes.data?.billing;
  const plan = addToPro ? 'pro' : getPlanTier(selection);
  const billing = addToPro ? (oldBilling && oldBilling !== 'daily' ? oldBilling : 'monthly') : getBilling(selection);
  const expires = getPlanExpiry(selection, active ? new Date(before.plan_expires_at) : now).toISOString();

  // Only while the row is as we read it, so a payment landing now isn't undone.
  const update = db.from('profiles')
    .update({ plan, plan_expires_at: expires, updated_at: now.toISOString() })
    .eq('id', userId).eq('plan', before.plan);
  const { data: changed, error } = await (before.plan_expires_at
    ? update.eq('plan_expires_at', before.plan_expires_at)
    : update.is('plan_expires_at', null)).select('id');
  if (error) throw new Error(error.message);
  if (!changed?.length) throw new Error('The plan changed at the same time');

  const { error: subError } = await db.from('subscriptions').upsert({
    user_id: userId, plan, billing, status: 'active',
    // Keep the link to a real Paystack charge if there is one.
    paystack_reference: subRes.data?.paystack_reference ?? `admin-restore-${crypto.randomUUID()}`,
    current_period_start: (active && subRes.data?.current_period_start) || now.toISOString(),
    current_period_end: expires,
    currency: 'NGN', price: PLAN_AMOUNTS_KOBO[selection] / 100,
    updated_at: now.toISOString(),
  }, { onConflict: 'user_id' });
  if (subError) {
    const { error: undoError } = await db.from('profiles')
      .update({ plan: before.plan, plan_expires_at: before.plan_expires_at })
      .eq('id', userId).eq('plan_expires_at', expires);
    throw new Error(undoError ? `${subError.message}; and the profile kept the new plan: ${undoError.message}` : subError.message);
  }

  return {
    plan, billing, expires_at: expires,
    previous_plan: before.plan, previous_expires_at: before.plan_expires_at, extended_existing: active,
  };
}

/**
 * Put members on Free now and drop any time they have left, so a later
 * purchase starts from its own date. Admin accounts are skipped. Returns how
 * many members changed.
 */
export async function endPaidTime(db: Db, userIds: string[]): Promise<number> {
  const now = new Date().toISOString();
  const { data, error } = await db.from('profiles')
    .update({ plan: 'free', plan_expires_at: null, updated_at: now })
    .in('id', userIds).neq('role', 'admin').select('id');
  if (error) throw new Error(error.message);
  const { error: subError } = await db.from('subscriptions')
    .update({ status: 'expired', current_period_end: now, updated_at: now })
    .in('user_id', (data ?? []).map(row => row.id)).eq('status', 'active');
  if (subError) throw new Error(subError.message);
  return data?.length ?? 0;
}
