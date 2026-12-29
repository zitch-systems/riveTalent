// app/api/cron/hiring/route.ts
// Works out where each live job hires from (lib/jobs/hiring-check.ts), and once
// a day records this month's Remote Hiring Index numbers. Runs every 15 minutes:
// each run handles at most a few thousand location rows and a few dozen ads, so
// the first full pass over the live jobs is spread over several hours.
import { NextRequest, NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import { requireCronSecret } from '@/lib/cron-auth';
import { acquireCronLock, releaseCronLock } from '@/lib/cron-lock';
import { loadActiveAiConfig } from '@/lib/ai/provider';
import { runAiPass, runRulesPass } from '@/lib/jobs/hiring-check';
import { refreshHiringIndexSnapshot } from '@/lib/insights/hiring-index';
import { logError, logWarn } from '@/lib/log';

export const maxDuration = 120;

const LOCK = 'hiring-check';
const SNAPSHOT_EVERY_MS = 20 * 3600_000;

type Snapshot = 'fresh' | 'refreshed' | 'waiting' | 'failed';

async function snapshotIfDue(db: ReturnType<typeof createAdminSupabaseClient>, backlogDone: boolean): Promise<Snapshot> {
  const month = `${new Date().toISOString().slice(0, 7)}-01`;
  const { data } = await db.from('hiring_index_snapshots').select('updated_at').eq('month', month).maybeSingle();
  const last = data?.updated_at ? new Date(data.updated_at).getTime() : 0;
  if (Date.now() - last < SNAPSHOT_EVERY_MS) return 'fresh';
  // Count only once every live job has been read, so the month's record is whole.
  if (!backlogDone) return 'waiting';
  const result = await refreshHiringIndexSnapshot(db);
  if (!result.ok) {
    logWarn({ event: 'cron.hiring.snapshot_failed', error: result.error });
    return 'failed';
  }
  try { revalidateTag('hiring-index', 'max'); }
  catch (err: any) { logWarn({ event: 'cron.hiring.revalidate_failed', error: err?.message ?? String(err) }); }
  return 'refreshed';
}

// The function may run 120 s. The AI step starts new calls only while there is
// time for one more 30 s call and the monthly count after it.
const LIMIT_MS = 120_000;
const RESERVE_MS = 45_000;

export async function GET(req: NextRequest) {
  const began = Date.now();
  const auth = requireCronSecret(req, 'cron.hiring');
  if (!auth.ok) return auth.res;

  const db = createAdminSupabaseClient();
  const lock = await acquireCronLock(db, LOCK, 150);
  if (lock.error) return NextResponse.json({ success: false, error: lock.error }, { status: 500 });
  if (!lock.handle) return NextResponse.json({ success: true, skipped: 'locked' });

  try {
    const rules = await runRulesPass(db, { batch: 1000, maxBatches: 5, budgetMs: 45_000 });
    // A failed location write leaves those jobs for the next run; the AI step
    // reads other jobs, so it still runs.
    if (rules.error) logError({ event: 'cron.hiring.rules_failed', error: rules.error });
    const aiBudget = Math.min(40_000, LIMIT_MS - RESERVE_MS - (Date.now() - began));
    const ai = await runAiPass(db, { config: await loadActiveAiConfig(), limit: 24, perCall: 8, budgetMs: Math.max(0, aiBudget) });
    if (ai.error) logWarn({ event: 'cron.hiring.ai_failed', error: ai.error });
    const snapshot = await snapshotIfDue(db, rules.done);

    const success = !rules.error && !ai.error && snapshot !== 'failed';
    const status = success ? 200 : rules.error ? 500 : 502;
    return NextResponse.json({ success, rules, ai, snapshot }, { status });
  } catch (err: any) {
    logError({ event: 'cron.hiring.failed', error: err?.message ?? String(err) });
    return NextResponse.json({ success: false, error: 'hiring check failed' }, { status: 500 });
  } finally {
    await releaseCronLock(db, lock.handle);
  }
}
