// lib/referral/attribution.ts
// Links a brand-new user to the agent whose referral link brought them in.
//
// Called at the signup choke-points (the email/password auto-confirm flow via
// /api/referral/attribute, and the OAuth / email-confirm first login in
// /auth/callback). The `rj44_ref` cookie carries the agent's code from the
// moment of the click; here we resolve it to an agent and stamp
// profiles.referred_by — but only ONCE, never for the agent's own account,
// and only for a GENUINELY NEW account: created within the last
// REFERRAL_ATTRIBUTION_WINDOW_HOURS and with no prior paid plan,
// subscription or Paystack payment. Without that gate a 30-day `rj44_ref`
// cookie (or a hand-posted {code}) could claim an existing paying member at
// their next login and earn the agent commission on renewals they didn't
// drive (audit 2026-12-11, R1).
import type { SupabaseClient } from '@supabase/supabase-js';
import { logError, logInfo } from '@/lib/log';

// Matches randomReferralCode output plus a little slack for any future
// human-readable codes. Anything outside this set can't be a real code, so
// we skip the DB round-trip.
const CODE_RE = /^[A-Za-z0-9_-]{1,40}$/;

/** An account older than this at attribution time is never attributed. */
export const REFERRAL_ATTRIBUTION_WINDOW_HOURS = 24;
const WINDOW_MS = REFERRAL_ATTRIBUTION_WINDOW_HOURS * 60 * 60 * 1000;

function parseTime(v: unknown): number | null {
  if (typeof v !== 'string' || !v) return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? t : null;
}

/**
 * True only for an account that is new and has never paid. Fails closed: a
 * missing profile, an unparseable creation time or a failed lookup all mean
 * "not eligible".
 */
async function isNewUnpaidAccount(
  admin: SupabaseClient,
  userId: string,
  accountCreatedAt: string | null | undefined,
): Promise<boolean> {
  const { data: profile, error } = await admin
    .from('profiles')
    .select('created_at, plan, plan_expires_at')
    .eq('id', userId)
    .maybeSingle();
  if (error || !profile) return false;

  // Use the OLDEST known creation time: the auth account can predate its
  // profile row (e.g. a profile recreated by the callback's upsert).
  const times = [parseTime(profile.created_at), parseTime(accountCreatedAt)];
  if (times[0] === null) return false;
  const createdAt = Math.min(...times.filter((t): t is number => t !== null));
  if (Date.now() - createdAt > WINDOW_MS) return false;

  // Any trace of a past or present paid entitlement disqualifies. (The
  // profiles.paystack_* columns are deliberately not read: they are absent
  // on databases built from setup.sql, and the subscriptions /
  // paystack_transactions ledgers below are the authoritative record.)
  if ((profile.plan ?? 'free') !== 'free' || profile.plan_expires_at) return false;

  const [subs, txns] = await Promise.all([
    admin.from('subscriptions').select('id', { count: 'exact', head: true }).eq('user_id', userId),
    admin.from('paystack_transactions').select('reference', { count: 'exact', head: true }).eq('user_id', userId),
  ]);
  if (subs.error || txns.error) return false;
  if ((subs.count ?? 0) > 0 || (txns.count ?? 0) > 0) return false;
  return true;
}

export async function attributeReferral(
  admin: SupabaseClient,
  opts: {
    userId: string;
    code: string | null | undefined;
    /** auth.users.created_at, when the caller has it (both callers do). */
    accountCreatedAt?: string | null;
  },
): Promise<{ attributed: boolean }> {
  const code = (opts.code ?? '').trim();
  if (!code || !CODE_RE.test(code)) return { attributed: false };

  try {
    const { data: agent } = await admin
      .from('profiles')
      .select('id, role')
      .eq('referral_code', code)
      .maybeSingle();
    // Only live agents earn attribution. A code that maps to a demoted /
    // deleted account is ignored.
    if (!agent || agent.role !== 'agent') return { attributed: false };
    if (agent.id === opts.userId) return { attributed: false };

    if (!(await isNewUnpaidAccount(admin, opts.userId, opts.accountCreatedAt))) {
      logInfo({ event: 'referral.attribution_ineligible', user_id: opts.userId, agent_id: agent.id });
      return { attributed: false };
    }

    // `.is('referred_by', null)` makes this idempotent and one-shot: a user
    // who is already attributed (to this or any agent) is never re-stamped,
    // so a later click on a different link can't steal an existing referral.
    const { data: updated, error } = await admin
      .from('profiles')
      .update({ referred_by: agent.id, updated_at: new Date().toISOString() })
      .eq('id', opts.userId)
      .is('referred_by', null)
      .select('id')
      .maybeSingle();

    if (error) {
      logError({ event: 'referral.attribute_failed', error: error.message, user_id: opts.userId });
      return { attributed: false };
    }
    if (updated) logInfo({ event: 'referral.attributed', user_id: opts.userId, agent_id: agent.id });
    return { attributed: !!updated };
  } catch (err: any) {
    logError({ event: 'referral.attribute_exception', error: err?.message ?? String(err) });
    return { attributed: false };
  }
}
