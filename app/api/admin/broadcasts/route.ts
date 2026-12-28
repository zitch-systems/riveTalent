// app/api/admin/broadcasts/route.ts
//
// Admin broadcast email composer. Send a single subject + html body
// out to a slice of registered users, filtered by plan and email-
// confirmed status. Resend handles the actual delivery; this route
// orchestrates the fan-out and writes the audit row.
//
// Body:
//   { subject: string,
//     html:    string,
//     plan:    'all' | 'free' | 'daily' | 'pro',
//     onlyConfirmed: boolean,
//     testTo?: string                // when set, send ONLY to that
//                                    // address — preview pass before
//                                    // the real fan-out
//   }
//
// Safety gates:
//   * admin-gated end-to-end via requireAdmin
//   * test sends bypass the audience filter so an admin can
//     QA the template against their own inbox first
//   * a single broadcast is capped at MAX_RECIPIENTS, and says how
//     many people that left out
//   * always writes a broadcast.send audit row with counts so the
//     action is traceable
import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/auth';
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import { recordAdminAction } from '@/lib/admin/audit';
import { sendEmail, sendEmails } from '@/lib/email/send';
import { unsubscribeHeaders, unsubscribeUrl } from '@/lib/email/unsubscribe';
import { logError, logInfo, logWarn } from '@/lib/log';

/**
 * Appended to every broadcast body. The admin composes free-form HTML and
 * can't be relied on to include an opt-out, so we add one unconditionally
 * rather than making it a checkbox someone forgets. Returns '' when no
 * signing key is configured — better an unchanged body than a dead link.
 */
function unsubscribeFooter(userId: string): string {
  const url = unsubscribeUrl(userId, 'marketing');
  if (!url) return '';
  // #78716c, not the stone-400 (#a8a29e) this used to be: at 12px on white
  // that sat at 2.5:1, under the 4.5:1 WCAG AA floor — and an opt-out nobody
  // can read is the one that turns into a spam complaint.
  return `<hr style="border:none;border-top:1px solid #e7e5e4;margin:32px 0">
<p style="margin:0;color:#78716c;font-size:12px;line-height:1.6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
You're receiving this because you have a RiveTalent AI account.
<a href="${url}" style="color:#78716c;text-decoration:underline">Unsubscribe from marketing emails</a>.
</p>`;
}

// 2,000 recipients are 20 requests of 100 messages, one after another. That
// fits inside a minute; anything bigger needs a background worker.
export const maxDuration = 60;

const ALLOWED_PLANS = new Set(['all', 'free', 'daily', 'pro']);
const MAX_RECIPIENTS = 2000;
const PAGE_SIZE      = 1000; // the most rows one query returns
const EMAIL_RE       = /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/;

interface Body {
  subject?:       string;
  html?:          string;
  plan?:          string;
  onlyConfirmed?: boolean;
  testTo?:        string;
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.res;

  let body: Body = {};
  try { body = await req.json(); } catch {}

  const subject = String(body.subject ?? '').trim().slice(0, 200);
  const html    = String(body.html ?? '').trim().slice(0, 50_000);
  const plan    = String(body.plan ?? 'all');
  const onlyConfirmed = body.onlyConfirmed !== false; // default true

  if (!subject || !html) {
    return NextResponse.json({ error: 'subject and html body are required' }, { status: 400 });
  }
  if (!ALLOWED_PLANS.has(plan)) {
    return NextResponse.json({ error: 'plan must be one of all, free, daily, pro' }, { status: 400 });
  }

  // ── Test send branch ─────────────────────────────────────────────
  // The composer offers a "send test to me first" button so admins
  // verify rendering + spam-folder placement against a known address
  // before the real fan-out. Bypasses the audience filter entirely.
  if (typeof body.testTo === 'string' && body.testTo.trim()) {
    const testTo = body.testTo.trim().toLowerCase();
    if (!EMAIL_RE.test(testTo)) {
      return NextResponse.json({ error: 'Invalid testTo address' }, { status: 400 });
    }
    const ok = await sendEmail({ to: testTo, subject: `[TEST] ${subject}`, html: html + unsubscribeFooter(auth.adminId) });
    await recordAdminAction({
      adminId: auth.adminId, adminEmail: auth.adminEmail,
      action: 'broadcast.test_send', targetType: null, targetId: null,
      metadata: { to: testTo, subject, plan, only_confirmed: onlyConfirmed, ok },
    });
    if (!ok) return NextResponse.json({ error: 'Test send failed.' }, { status: 500 });
    return NextResponse.json({ success: true, mode: 'test', sentTo: testTo });
  }

  // ── Audience resolve ─────────────────────────────────────────────
  const supabase = createAdminSupabaseClient();
  // Confirmed-only filter requires a join against auth.users. The
  // profiles table doesn't carry email_confirmed_at, but profiles.id
  // = auth.users.id, so we resolve the auth set first and intersect.
  //
  // listUsers caps at 1000 rows per call (Supabase Admin SDK
  // default + max). At total > 1000 the previous single-page call
  // silently excluded confirmed users on page 2+ from EVERY
  // broadcast — they'd never receive a message. Paginate until a
  // short page lands or we hit the hard cap, which corresponds to
  // MAX_PAGES_TOTAL × PAGE_SIZE auth users.
  let confirmedIds: Set<string> | null = null;
  if (onlyConfirmed) {
    const MAX_PAGES_TOTAL = 10; // up to 10k auth users
    const acc = new Set<string>();
    for (let page = 1; page <= MAX_PAGES_TOTAL; page++) {
      const { data, error: authErr } = await supabase.auth.admin.listUsers({ page, perPage: PAGE_SIZE });
      if (authErr) {
        logError({ event: 'broadcast.list_users_failed', admin_email: auth.adminEmail, page, error: authErr.message });
        return NextResponse.json({ error: 'Failed to resolve audience.' }, { status: 500 });
      }
      for (const u of data.users) {
        if (u.email_confirmed_at) acc.add(u.id);
      }
      // A short page = last page. SDK doesn't expose a total count.
      if (data.users.length < PAGE_SIZE) break;
      if (page === MAX_PAGES_TOTAL) {
        // Hard cap hit — log so we know when the simple paginator
        // outgrows itself and we need to refactor to a streaming
        // join. At 10k auth users we already need a different shape
        // for the broadcast anyway.
        logWarn({ event: 'broadcast.list_users_capped', admin_email: auth.adminEmail, pages: MAX_PAGES_TOTAL });
      }
    }
    confirmedIds = acc;
  }

  // Opt-outs, suspended accounts and undeliverable addresses are left out. An
  // ignored opt-out is what turns an unsubscribe into a spam complaint, and
  // the complaint rate is domain-wide: it degrades the signup confirmation and
  // password-reset mail too. The bounce and complaint columns are written only
  // by /api/webhooks/resend.
  //
  // Everyone is read and filtered before the cap, so people who opted out
  // don't take the place of people who didn't.
  const recipients: Array<{ id: string; email: string }> = [];
  let optedOut = 0;
  for (let from = 0; ; from += PAGE_SIZE) {
    let q = supabase
      .from('profiles')
      .select('id, email, email_prefs')
      .not('email', 'is', null)
      .or('suspended.is.null,suspended.eq.false')
      .is('email_bounced_at', null)
      .is('email_complained_at', null);
    if (plan !== 'all') q = q.eq('plan', plan);
    const { data, error } = await q.order('id').range(from, from + PAGE_SIZE - 1);
    if (error) {
      logError({ event: 'broadcast.profile_query_failed', admin_email: auth.adminEmail, error: error.message });
      return NextResponse.json({ error: 'Failed to resolve audience.' }, { status: 500 });
    }
    for (const p of data ?? []) {
      if (!EMAIL_RE.test(p.email) || (confirmedIds && !confirmedIds.has(p.id))) continue;
      // Absent key = opted in (the column default, and the fallback served by
      // /api/profile/email-prefs), so only an explicit `false` suppresses.
      if (p.email_prefs?.marketing === false) { optedOut++; continue; }
      recipients.push({ id: p.id, email: p.email });
    }
    if ((data?.length ?? 0) < PAGE_SIZE) break;
  }

  const leftOut = Math.max(0, recipients.length - MAX_RECIPIENTS);
  recipients.length = Math.min(recipients.length, MAX_RECIPIENTS);

  if (recipients.length === 0) {
    return NextResponse.json({
      success: false,
      reason: 'no_recipients',
      audience_count: 0,
    }, { status: 200 });
  }

  // ── Fan-out ──────────────────────────────────────────────────────
  // The footer and header are per person, so the link is signed for whoever
  // actually received the message.
  const accepted = await sendEmails(recipients.map(r => ({
    to: r.email,
    subject,
    html: html + unsubscribeFooter(r.id),
    headers: unsubscribeHeaders(r.id, 'marketing'),
  })));
  const failedIds = recipients.filter((_, i) => !accepted[i]).map(r => r.id);
  const failed = failedIds.length;
  const sent   = recipients.length - failed;

  if (failed > 0) {
    logWarn({ event: 'broadcast.partial_failure', admin_email: auth.adminEmail, sent, failed, total: recipients.length });
  }
  logInfo({ event: 'broadcast.sent', admin_email: auth.adminEmail, sent, failed, audience: recipients.length, plan, only_confirmed: onlyConfirmed });

  await recordAdminAction({
    adminId: auth.adminId, adminEmail: auth.adminEmail,
    action: 'broadcast.send', targetType: null, targetId: null,
    metadata: {
      subject,
      plan,
      only_confirmed: onlyConfirmed,
      audience: recipients.length,
      sent,
      failed,
      failed_ids: failedIds.slice(0, 100),
      left_out: leftOut,
      // Surfaced so an admin seeing a smaller audience than they expected can
      // tell "people opted out" from "the query is broken".
      opted_out: optedOut,
    },
  });

  return NextResponse.json({
    success: true,
    audience_count: recipients.length,
    sent,
    failed,
    left_out: leftOut,
    opted_out: optedOut,
  });
}
