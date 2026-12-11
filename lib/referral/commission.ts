// lib/referral/commission.ts
// Records an agent's commission when one of their referrals pays.
//
// Source of truth (audit R2, migration v80): the commission row is written by
// the SQL function record_referral_commission(reference), which derives
// agent, rate, plan, billing and amount from the paystack_transactions ledger.
// fulfill_paystack_charge calls it on EVERY successful call — credited or
// "already recorded" — so the webhook, the web verify redirect, the mobile
// edge paystack-verify and the reconcile sweep all record it, whichever of
// them credited first. Idempotency comes from the partial unique index
// agent_commissions_reference_key (v33): an insert for a reference that
// already has a row is `on conflict do nothing`.
//
// This TS helper is a belt-and-braces call into the same RPC for callers that
// still invoke it (the web verify route). It never throws: commission
// bookkeeping must not break the payment credit it rides alongside, but
// failures are logged, not swallowed.
import type { SupabaseClient } from '@supabase/supabase-js';
import { logError, logInfo, logWarn } from '@/lib/log';

export async function recordReferralCommission(
  admin: Pick<SupabaseClient, 'rpc'>,
  opts: {
    reference?: string | null; // Paystack reference (idempotency key) — required
    referredUserId?: string;
    // Accepted for backward compatibility; the RPC reads these from the ledger.
    plan?: string;
    billing?: string | null;
    amount?: number;
    currency?: string | null;
  },
): Promise<void> {
  if (!opts.reference) {
    logWarn({ event: 'referral.commission_missing_reference', user_id: opts.referredUserId ?? null });
    return;
  }
  try {
    const { data, error } = await admin.rpc('record_referral_commission', { p_reference: opts.reference });
    if (error) {
      logError({ event: 'referral.commission_rpc_failed', reference: opts.reference, error: error.message });
      return;
    }
    if (data?.recorded) {
      logInfo({
        event: 'referral.commission_recorded', reference: opts.reference,
        agent_id: data.agent_id ?? null, user_id: opts.referredUserId ?? null, commission: data.commission ?? null,
      });
    }
  } catch (err: any) {
    logError({ event: 'referral.commission_exception', reference: opts.reference, error: err?.message ?? String(err) });
  }
}
