// app/api/cron/job-alerts/route.ts
//
// Emails each Pro member the remote jobs added since their last email that
// match their alerts: one email per member, with a section per alert. Runs at
// 07:00 UTC (vercel.json), after the daily import.
import { NextRequest, NextResponse } from 'next/server';
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import { requireCronSecret } from '@/lib/cron-auth';
import { resolvePlan } from '@/lib/auth/plan';
import { canUseJobAlerts } from '@/lib/auth/requester-plan';
import { sendEmails, type SendEmailOptions } from '@/lib/email/send';
import { jobAlertEmail, type AlertMatches } from '@/lib/email/templates';
import { unsubscribeHeaders, unsubscribeUrl } from '@/lib/email/unsubscribe';
import { alertKey, alertLabel, alertPath, jobsForAlert } from '@/lib/job-alerts';
import { logError, logWarn } from '@/lib/log';

// The platform ends the run at 120 seconds, so searching stops here to leave
// time to send. Whoever is left goes first tomorrow.
const SEARCH_DEADLINE_MS = 80_000;
// A second run on the same day sends nobody a second email.
const RESEND_GUARD_MS = 20 * 3_600_000;
// How far back a first email looks, and for how long a failed one is made up for.
const LOOK_BACK_MS = 3 * 86_400_000;
// Mail clients cut a long email short, and the unsubscribe link with it.
const MAX_JOBS_PER_EMAIL = 40;
const PAGE_SIZE = 1000; // the most rows one query returns

const COLUMNS = 'id, user_id, category, keywords, last_sent_at, '
  + 'profiles(name, email, role, plan, plan_expires_at, email_prefs, suspended, email_bounced_at, email_complained_at)';

interface AlertRow {
  id: string; user_id: string; category: string | null; keywords: string | null; last_sent_at: string | null;
  profiles: {
    name: string | null; email: string | null; role: string | null; plan: string | null; plan_expires_at: string | null;
    email_prefs: Record<string, boolean> | null; suspended: boolean | null;
    email_bounced_at: string | null; email_complained_at: string | null;
  } | null;
}

/** Why a member gets no email, or null when they do. */
function heldBack({ profiles: p }: AlertRow): 'not_pro' | 'opted_out' | null {
  if (!p?.email || !canUseJobAlerts(resolvePlan({ role: p.role, dbPlan: p.plan, planExpiresAt: p.plan_expires_at }))) return 'not_pro';
  // A setting that was never changed counts as on. An address that bounced or
  // reported us as spam is recorded by /api/webhooks/resend.
  if (p.email_prefs?.job_alerts === false || p.suspended || p.email_bounced_at || p.email_complained_at) return 'opted_out';
  return null;
}

export async function GET(req: NextRequest) {
  const auth = requireCronSecret(req, 'cron.job_alerts');
  if (!auth.ok) return auth.res;

  const startedAt = Date.now();
  const now = new Date(startedAt).toISOString();
  const db = createAdminSupabaseClient();
  const members = { sent: 0, failed: 0, not_pro: 0, opted_out: 0, already_sent: 0, nothing_new: 0, deferred: 0 };

  // Whoever has waited longest first, so a run that stops early never leaves
  // out the same people twice.
  const byMember = new Map<string, AlertRow[]>();
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await db
      .from('job_alerts')
      .select(COLUMNS)
      .eq('active', true)
      .order('last_sent_at', { ascending: true, nullsFirst: true })
      .order('id')
      .range(from, from + PAGE_SIZE - 1);
    if (error) {
      logError({ event: 'cron.job_alerts.read_failed', error: error.message });
      return NextResponse.json({ success: false, error: 'Could not read the alerts.' }, { status: 500 });
    }
    const rows = data as unknown as AlertRow[];
    for (const row of rows) byMember.set(row.user_id, [...byMember.get(row.user_id) ?? [], row]);
    if (rows.length < PAGE_SIZE) break;
  }

  // Members who ask for the same thing share one search.
  const searches = new Map<string, ReturnType<typeof jobsForAlert>>();
  const search = (alert: AlertRow) => {
    const since = new Date(Math.max(startedAt - LOOK_BACK_MS, Date.parse(alert.last_sent_at ?? '') || 0)).toISOString();
    const key = `${since} ${alertKey(alert)}`;
    if (!searches.has(key)) searches.set(key, jobsForAlert(db, alert, since, now));
    return searches.get(key)!;
  };

  const outbox: { alertIds: string[]; email: SendEmailOptions }[] = [];
  for (const [userId, alerts] of byMember) {
    const reason = heldBack(alerts[0]);
    if (reason) { members[reason]++; continue; }
    if (alerts.some(a => startedAt - Date.parse(a.last_sent_at ?? '') < RESEND_GUARD_MS)) { members.already_sent++; continue; }
    if (Date.now() - startedAt >= SEARCH_DEADLINE_MS) { members.deferred++; continue; }

    const matches: AlertMatches[] = [];
    const alertIds: string[] = [];
    const listed = new Set<string>();
    try {
      for (const alert of alerts) {
        if (listed.size >= MAX_JOBS_PER_EMAIL) break;
        const { jobs, more } = await search(alert);
        const unseen = jobs.filter(job => !listed.has(job.id));
        if (unseen.length === 0) continue;
        unseen.forEach(job => listed.add(job.id));
        alertIds.push(alert.id);
        matches.push({ label: alertLabel(alert), path: alertPath(alert), jobs: unseen, more });
      }
    } catch (err) {
      logError({ event: 'cron.job_alerts.search_failed', error: err instanceof Error ? err.message : String(err) });
      members.failed++;
      continue;
    }
    if (matches.length === 0) { members.nothing_new++; continue; }

    const profile = alerts[0].profiles!;
    outbox.push({
      alertIds,
      email: {
        to: profile.email!,
        ...jobAlertEmail(profile.name ?? 'there', matches, unsubscribeUrl(userId, 'job_alerts')),
        headers: unsubscribeHeaders(userId, 'job_alerts'),
      },
    });
  }

  const accepted = await sendEmails(outbox.map(message => message.email));
  members.sent = accepted.filter(Boolean).length;
  members.failed += accepted.length - members.sent;

  // Tomorrow's email starts where this one stopped.
  const sentIds = outbox.filter((_, i) => accepted[i]).flatMap(message => message.alertIds);
  for (let i = 0; i < sentIds.length; i += 100) {
    const { error } = await db.from('job_alerts').update({ last_sent_at: now }).in('id', sentIds.slice(i, i + 100));
    if (error) logWarn({ event: 'cron.job_alerts.mark_sent_failed', error: error.message });
  }

  // A 500 is how a run that left people out shows up as failed in the cron log.
  const success = members.failed === 0 && members.deferred === 0;
  if (!success) logError({ event: 'cron.job_alerts.incomplete', ...members });
  return NextResponse.json({ success, members }, { status: success ? 200 : 500 });
}
