// lib/paystack/reversal.ts
// Refunds and chargebacks (audit B2). Paystack sends:
//   refund.processed       data.transaction_reference (+ data.transaction.reference on
//                          some payloads), data.id / data.refund_reference, data.amount
//                          in kobo (sometimes a numeric string)
//   charge.dispute.create  data.id, data.transaction.reference, status
//   charge.dispute.remind  same shape — a reminder, never acted on
//   charge.dispute.resolve data.resolution: 'merchant-accepted' / 'auto-accepted'
//                          (customer wins → money leaves us) or 'declined' (merchant won)
// Field names are read defensively: a payload we cannot interpret is never
// silently dropped — it becomes an ops alert instead.
//
// The revocation itself is one atomic SQL call (reverse_paystack_charge, v80);
// see the rule documented at the top of supabase/migration_v80_payment_reversals.sql.
import type { createAdminSupabaseClient } from '@/lib/supabase/server';

export type ReversalKind = 'refund' | 'chargeback';

export type ReversalAction =
  | { action: 'reverse'; kind: ReversalKind; reference: string; reversalKey: string; amount: number | null }
  | { action: 'alert'; reason: 'dispute_opened' | 'dispute_resolution_unknown' | 'missing_reference';
      event: string; reference: string | null; disputeId: string | null }
  | { action: 'ignore'; reason: string; event: string; reference: string | null };

export const REVERSAL_EVENTS = new Set([
  'refund.processed', 'charge.dispute.create', 'charge.dispute.remind', 'charge.dispute.resolve',
]);

function str(v: unknown): string | null {
  if (typeof v === 'string' && v.trim()) return v.trim();
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  return null;
}

function positiveKobo(v: unknown): number | null {
  const n = typeof v === 'string' ? Number(v) : v;
  return typeof n === 'number' && Number.isInteger(n) && n > 0 ? n : null;
}

function chargeReference(d: any): string | null {
  return str(d?.transaction_reference) ?? str(d?.transaction?.reference) ?? str(d?.reference);
}

/** Interpret a Paystack refund/dispute webhook. Returns null for other events. */
export function parseReversalEvent(event: { event?: unknown; data?: any }): ReversalAction | null {
  const name = typeof event?.event === 'string' ? event.event : '';
  if (!REVERSAL_EVENTS.has(name)) return null;
  const d = event.data ?? {};
  const reference = chargeReference(d);

  if (name === 'refund.processed') {
    if (!reference) return { action: 'alert', reason: 'missing_reference', event: name, reference: null, disputeId: null };
    const amount = positiveKobo(d.amount);
    const refundId = str(d.id) ?? str(d.refund_reference) ?? `${reference}:${amount ?? 'full'}`;
    return { action: 'reverse', kind: 'refund', reference, reversalKey: `refund:${refundId}`, amount };
  }

  const disputeId = str(d.id);
  if (name === 'charge.dispute.remind') {
    return { action: 'ignore', reason: 'dispute_reminder', event: name, reference };
  }
  if (name === 'charge.dispute.create') {
    // Open disputes are not lost yet: tell ops (they have a deadline to respond).
    return { action: 'alert', reason: 'dispute_opened', event: name, reference, disputeId };
  }
  // charge.dispute.resolve
  const resolution = String(d.resolution ?? '').toLowerCase();
  if (resolution === 'declined') {
    return { action: 'ignore', reason: 'dispute_won_by_merchant', event: name, reference };
  }
  if (!resolution.includes('accepted')) {
    return { action: 'alert', reason: 'dispute_resolution_unknown', event: name, reference, disputeId };
  }
  if (!reference) return { action: 'alert', reason: 'missing_reference', event: name, reference: null, disputeId };
  // Chargebacks reverse the whole charge; refund_amount's unit is not
  // reliably documented, so the full remaining amount is reversed.
  return {
    action: 'reverse', kind: 'chargeback', reference,
    reversalKey: `dispute:${disputeId ?? reference}`, amount: null,
  };
}

export interface ReversalResult {
  status: 'reversed' | 'duplicate' | 'charge_not_found';
  user_id?: string | null;
  charge_status?: string;
  amount?: number;
  revoked_seconds?: number;
  previous_expires_at?: string | null;
  new_expires_at?: string | null;
  downgraded?: boolean;
  is_admin?: boolean;
  commissions_reversed?: number;
  commission_paid_out?: boolean;
}

/** Atomic, idempotent (per reversal key) revocation. Throws so the webhook 503s and Paystack retries. */
export async function reversePaystackCharge(
  db: ReturnType<typeof createAdminSupabaseClient>,
  action: Extract<ReversalAction, { action: 'reverse' }>,
): Promise<ReversalResult> {
  const { data, error } = await db.rpc('reverse_paystack_charge', {
    p_reference: action.reference,
    p_reversal_key: action.reversalKey,
    p_kind: action.kind,
    p_amount: action.amount,
  });
  if (error) throw new Error(`Payment reversal failed: ${error.message}`);
  if (!data || typeof data.status !== 'string') throw new Error('Invalid payment reversal result');
  return data as ReversalResult;
}
