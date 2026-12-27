// lib/paystack/alerts.ts
// Ops e-mails for payment events a human has to act on. Every dynamic value
// is HTML-escaped: the signature proves the payload came from Paystack, not
// that metadata echoed from checkout is safe HTML.
import type { createAdminSupabaseClient } from '@/lib/supabase/server';
import { sendEmail } from '@/lib/email/send';
import { logError, logWarn } from '@/lib/log';

const ADMIN_NOTIFY = process.env.CONTACT_EMAIL ?? 'hello@remotejobs44.com';

export function escapeHtml(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function naira(kobo: unknown): string {
  return typeof kobo === 'number' && Number.isFinite(kobo) ? `₦${(kobo / 100).toLocaleString()}` : 'unknown';
}

function list(items: Record<string, unknown>): string {
  return `<ul>${Object.entries(items)
    .map(([k, v]) => `<li><strong>${escapeHtml(k)}:</strong> ${escapeHtml(v)}</li>`).join('')}</ul>`;
}

async function notifyOps(subject: string, html: string, context: Record<string, unknown>): Promise<void> {
  try {
    await sendEmail({ to: ADMIN_NOTIFY, subject: `[RiveTalent AI] ${subject}`, html });
  } catch (err: any) {
    logError({ event: 'paystack.ops_alert_failed', subject, error: err?.message ?? String(err), ...context });
  }
}

/**
 * B3: a paid charge that could not be credited (e.g. a Day Pass landing while
 * Pro is active) sits in the ledger as status 'needs_review'. Claim the alert
 * on the ledger row first so webhook retries and reconcile runs e-mail once.
 */
export async function alertChargeNeedsReview(
  db: ReturnType<typeof createAdminSupabaseClient>,
  charge: { reference: string; userId: string; plan: string; amountKobo: number; source: string; reason?: string | null },
): Promise<boolean> {
  const { data, error } = await db.from('paystack_transactions')
    .update({ review_notified_at: new Date().toISOString() })
    .eq('reference', charge.reference)
    .eq('status', 'needs_review')
    .is('review_notified_at', null)
    .select('reference');
  // If the claim itself fails, alert anyway: a duplicate e-mail beats silence.
  if (error) {
    logError({ event: 'paystack.review_claim_failed', reference: charge.reference, error: error.message });
  } else if (!Array.isArray(data) || data.length === 0) {
    return false; // already alerted
  }
  logWarn({ event: 'paystack.charge_needs_review', reference: charge.reference, user_id: charge.userId,
    plan: charge.plan, source: charge.source, reason: charge.reason ?? null });
  await notifyOps('Paid charge needs review — refund or credit manually', `
    <p>A successful Paystack charge was recorded but <strong>not credited</strong>
    (${escapeHtml(charge.reason ?? 'needs review')}). The customer has paid and received nothing.</p>
    ${list({ Reference: charge.reference, 'User id': charge.userId, Plan: charge.plan,
      Amount: naira(charge.amountKobo), 'Detected by': charge.source })}
    <p>Action: refund it in the Paystack dashboard (the refund webhook will mark the ledger row
    refunded), or credit the time manually via Admin → User → Restore subscription.</p>`,
  { reference: charge.reference });
  return true;
}

export async function alertPaymentReversal(details: {
  kind: string; reference: string; reversalKey: string; userId?: string | null;
  chargeStatus?: string; revokedSeconds?: number; newExpiresAt?: string | null;
  downgraded?: boolean; isAdmin?: boolean; commissionPaidOut?: boolean;
}): Promise<void> {
  const days = ((details.revokedSeconds ?? 0) / 86_400).toFixed(2);
  await notifyOps(`Paystack ${details.kind} processed — access revoked`, `
    <p>A Paystack <strong>${escapeHtml(details.kind)}</strong> was applied to a credited charge.</p>
    ${list({ Reference: details.reference, Reversal: details.reversalKey, 'User id': details.userId ?? 'deleted',
      'Ledger status': details.chargeStatus ?? '', 'Days revoked': days,
      'New expiry': details.newExpiresAt ?? 'n/a', 'Downgraded to free': details.downgraded ? 'yes' : 'no',
      'Admin (not changed)': details.isAdmin ? 'yes' : 'no' })}
    ${details.commissionPaidOut ? '<p><strong>The agent commission for this charge was already paid out — claw it back manually.</strong></p>' : ''}`,
  { reference: details.reference });
}

export async function alertReversalNeedsAttention(details: {
  event: string; reason: string; reference: string | null; disputeId?: string | null;
}): Promise<void> {
  const subject = details.reason === 'dispute_opened'
    ? 'Paystack dispute opened — respond before the deadline'
    : details.reason === 'charge_not_found'
      ? 'Paystack refund/chargeback for an unmatched charge (not found in ledger)'
      : 'Paystack refund/chargeback could not be applied automatically';
  await notifyOps(subject, `
    <p>Paystack event <code>${escapeHtml(details.event)}</code> needs a human.</p>
    ${list({ Reason: details.reason, Reference: details.reference ?? 'missing', Dispute: details.disputeId ?? 'n/a' })}
    <p>No entitlement was changed automatically.</p>`,
  { reference: details.reference });
}
