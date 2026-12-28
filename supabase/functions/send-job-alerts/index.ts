// supabase/functions/send-job-alerts/index.ts
//
// Cron-invoked job-alert sender. Authenticates the scheduler via
// PUSH_CRON_SECRET (Bearer). For each user with a registered device, it finds
// new roles (last 24h) that match THEIR skills / target role and sends a
// personalised push + writes an in-app inbox row (migration_v42 notifications).
// Users with no skills set still get a generic "new jobs" alert.
//
// Deploy + schedule:
//   supabase functions deploy send-job-alerts
//   supabase secrets set PUSH_CRON_SECRET=<random>
//   # schedule it (pg_cron / Supabase cron) with Authorization: Bearer <secret>
//
// SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are injected automatically; runs with
// the service role (bypasses RLS to read tokens + write everyone's inbox rows).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.106.1';

// PostgREST caps an unpaged select at 1000 rows (db max_rows), so read tokens
// in pages; and keep each `.in()` list short enough for the request URL.
const TOKEN_PAGE = 1000;
const PROFILE_CHUNK = 200;
const JOB_LIMIT = 1000;

const EXPO_PUSH = 'https://exp.host/--/api/v2/push/send';

interface NewJob {
  id: string;
  title: string | null;
  skills: string[] | null;
  category: string | null;
}

Deno.serve(async (req: Request) => {
  const secret = Deno.env.get('PUSH_CRON_SECRET');
  // Fail closed: this function holds the service-role key. A missing secret
  // must disable the endpoint, never turn it into an unauthenticated sender.
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return new Response('forbidden', { status: 401 });
  }

  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  // Remote jobs people can open that were added in the last 24 hours. Boards
  // often report an older posting date, so that one only has to be recent; it
  // is also what the index is on. The service role skips the row rules that
  // hide flagged and expired jobs, so they are repeated here.
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  const { data: jobsData, error: jobsErr } = await supabase
    .from('jobs')
    .select('id,title,skills,category')
    .eq('is_active', true)
    .eq('workplace_type', 'remote')
    .or('flagged.is.null,flagged.eq.false')
    .or(`expires_at.is.null,expires_at.gt.${new Date(now).toISOString()}`)
    .gte('created_at', new Date(now - day).toISOString())
    .gte('posted_at', new Date(now - 14 * day).toISOString())
    .order('posted_at', { ascending: false })
    .limit(JOB_LIMIT);
  if (jobsErr) {
    console.error('send-job-alerts: jobs read failed', jobsErr);
    return Response.json({ error: 'jobs read failed' }, { status: 500 });
  }
  const newJobs = (jobsData ?? []) as NewJob[];
  if (newJobs.length === 0) return Response.json({ sent: 0, reason: 'no new jobs' });

  // Devices, grouped by owner. Paged (ordered by the primary key) so users past
  // the first 1000 tokens aren't silently dropped.
  const tokensByUser = new Map<string, string[]>();
  for (let from = 0; ; from += TOKEN_PAGE) {
    const { data: tokenRows, error: tokErr } = await supabase
      .from('device_push_tokens')
      .select('id, user_id, token')
      .order('id', { ascending: true })
      .range(from, from + TOKEN_PAGE - 1);
    if (tokErr) {
      console.error('send-job-alerts: token read failed', tokErr);
      return Response.json({ error: 'token read failed' }, { status: 500 });
    }
    const rows = (tokenRows ?? []) as { user_id: string; token: string }[];
    for (const r of rows) {
      if (!r.user_id || !r.token) continue;
      const arr = tokensByUser.get(r.user_id) ?? [];
      arr.push(r.token);
      tokensByUser.set(r.user_id, arr);
    }
    if (rows.length < TOKEN_PAGE) break;
  }
  const userIds = [...tokensByUser.keys()];
  if (userIds.length === 0) return Response.json({ sent: 0, reason: 'no devices' });

  // Those users' skills / target role (for matching), in chunks. A failed
  // lookup aborts the run: treating everyone as "no preferences" would send
  // the generic alert to every user who has opted into specific matches.
  const profById = new Map<string, { skills: string[]; targetRole: string }>();
  for (let i = 0; i < userIds.length; i += PROFILE_CHUNK) {
    const { data: profs, error: profErr } = await supabase
      .from('profiles')
      .select('id, skills, target_role')
      .in('id', userIds.slice(i, i + PROFILE_CHUNK));
    if (profErr) {
      console.error('send-job-alerts: profile lookup failed', profErr);
      return Response.json({ error: 'profile lookup failed' }, { status: 500 });
    }
    for (const p of (profs ?? []) as { id: string; skills: string[] | null; target_role: string | null }[]) {
      profById.set(p.id, { skills: (p.skills ?? []).map((s) => s.toLowerCase()), targetRole: (p.target_role ?? '').toLowerCase() });
    }
  }

  const notifications: Record<string, unknown>[] = [];
  const messages: Record<string, unknown>[] = [];

  for (const uid of userIds) {
    const prof = profById.get(uid);
    // A token whose owner has no profile row (deleted account mid-run) gets nothing.
    if (!prof) continue;
    const skillSet = new Set(prof?.skills ?? []);
    const role = prof?.targetRole ?? '';
    const personalised = skillSet.size > 0 || role.length > 0;

    let matched = newJobs;
    if (personalised) {
      matched = newJobs.filter((j) => {
        const overlap = (j.skills ?? []).some((s) => skillSet.has(String(s).toLowerCase()));
        const roleHit = role.length > 0 && String(j.title ?? '').toLowerCase().includes(role);
        return overlap || roleHit;
      });
      if (matched.length === 0) continue; // has preferences but nothing matched → don't spam
    }

    const top = matched[0];
    const title = personalised ? 'New roles match your skills' : 'New remote jobs';
    const body = matched.length === 1
      ? `${top.title ?? 'One new role'}. Tap to view.`
      : `${newJobs.length < JOB_LIMIT ? `${matched.length} new roles` : 'New roles'} since yesterday. Tap to view.`;

    notifications.push({ user_id: uid, type: 'job_alert', title, body, job_id: top.id });
    for (const tk of tokensByUser.get(uid) ?? []) {
      messages.push({ to: tk, title, body, data: { jobId: top.id }, sound: 'default' });
    }
  }

  if (notifications.length) {
    const { error: notifErr } = await supabase.from('notifications').insert(notifications);
    if (notifErr) console.error('send-job-alerts: inbox insert failed', notifErr);
  }

  // Expo accepts up to 100 messages per request.
  let sent = 0;
  for (let i = 0; i < messages.length; i += 100) {
    const chunk = messages.slice(i, i + 100);
    const res = await fetch(EXPO_PUSH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(chunk),
    });
    if (res.ok) sent += chunk.length;
  }

  return Response.json({ sent, notified: notifications.length, newJobs: newJobs.length });
});
