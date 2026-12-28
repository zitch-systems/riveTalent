// lib/ats-refresh.ts
// Recurring refresh of the ATS company boards already represented in the jobs
// table.
//
// Why this exists: ATS jobs (source='api') are imported once via the admin
// company-import / companies-refresh flow and were then never re-touched. The
// daily staleness sweep (app/api/cron/daily) deactivates any job whose
// last_seen_at is older than 60 days, so without a recurring "we still see
// this posting" signal every ATS posting was deactivated 60 days after we
// inserted it — even when the company still listed it. That single defect is
// what shrinks the public job count over time (the free aggregator feeds are a
// rounding error next to the ~34k ATS jobs).
//
// This module derives the ~1.1k distinct boards straight from jobs.source_url
// (via the stale_ats_boards() SQL function), re-fetches the least-recently-
// refreshed ones within a time budget, and for every posting still listed
// upstream: bumps last_seen_at AND reactivates it if the sweep had already
// retired it. Jobs an admin removed are flagged, and a flagged job stays hidden
// whatever this does. Genuinely-new postings are inserted. Best-effort
// and fully isolated: one board failing never aborts the run, and the time
// budget keeps it comfortably inside the caller's maxDuration.
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import { fetchATSDescription, fetchATSJobs } from '@/lib/ats-engine';
import { parseATSApiUrl, type ATSPlatform } from '@/lib/ats-detect';
import { dedupeByApplyUrl } from '@/lib/dedupe-jobs';
import { detectScam } from '@/lib/scam-detect';
import { syncATSSnapshot } from '@/lib/jobs/ats-snapshot';
import { guessType } from '@/lib/jobs/classify';
import { logInfo, logWarn, logError } from '@/lib/log';
import { acquireCronLock, releaseCronLock } from '@/lib/cron-lock';

type AdminSupabase = ReturnType<typeof createAdminSupabaseClient>;

// Mirrors /api/admin/companies/refresh — the search_vector GIN trigger on the
// jobs table can't take large INSERT batches reliably.
const INSERT_CHUNK = 25;
const ATS_REFRESH_LOCK = 'ats-refresh';
const ATS_REFRESH_LOCK_TTL_SECONDS = 10 * 60;
const BOARD_START_HEADROOM_MS = 25_000;

export interface ATSRefreshResult {
  boardsConsidered: number;
  boardsRefreshed: number;
  added: number;
  reactivated: number;
  removed: number;
  errors: number;
  timedOut: boolean;
  /** New boards found in aggregator links and read in this run. */
  discovered?: number;
  skipped?: boolean;
  /**
   * Set when the run could not start at all — the stale_ats_boards() RPC is
   * missing or errored, so there was no board list to walk. Distinguishes
   * "nothing was stale" from "the sweep never ran", which the all-zero
   * counters alone cannot: a missing function (PGRST202, the state this
   * module shipped in before migration_v70) returned the same zeros as a
   * healthy no-op and the cron reported success on top of them.
   */
  error?: string;
}

// Map an ATS fetcher's Partial<Job> (camelCase) onto a jobs-table row
// (snake_case), for the recurring refresh and the admin's own.
export function toJobRow(j: any): Record<string, any> {
  const row: Record<string, any> = {
    title:        j.title ?? 'Untitled',
    company:      j.company ?? 'Unknown',
    logo:         j.logo ?? (j.company ? String(j.company)[0] : '?'),
    category:     j.category ?? 'other',
    type:         guessType(j.type ?? '', j.title ?? ''),
    level:        j.level ?? null,
    salary_text: j.salaryText ?? null,
    workplace_hint: j.workplaceType ?? null,
    salary_min:   j.salaryMin ?? null,
    salary_max:   j.salaryMax ?? null,
    currency:     j.currency ?? 'USD',
    location:     j.location ?? 'Worldwide',
    timezone:     j.timezone ?? null,
    description:  j.description ?? '',
    requirements: j.requirements ?? null,
    skills:       j.skills ?? null,
    benefits:     j.benefits ?? null,
    apply_url:    j.applyUrl ?? null,
    apply_email:  j.applyEmail ?? null,
    posted_at:    j.posted ? new Date(j.posted).toISOString() : new Date().toISOString(),
    expires_at:   j.expires ?? null,
    featured:     false,
    is_new:       true,
    is_active:    true,
    source:       j.source ?? 'api',
    source_url:   j.sourceUrl ?? null,
    remote:       j.remote ?? true,
  };
  // Same first-pass scam screen the aggregator ingest applies — ATS boards are
  // first-party but not immune to a spammy/compromised posting, and this keeps
  // the two write paths consistent. flagged + flagged_reason are set on EVERY
  // row (explicit false/null when clean) so a batch mixing flagged and clean
  // rows doesn't NULL-override flagged's NOT NULL default via supabase-js's
  // union-of-keys insert column list.
  const scam = detectScam(row);
  row.flagged        = scam ? true : false;
  row.flagged_reason = scam ? scam.flagged_reason : null;
  return row;
}

// Refresh the least-recently-seen ATS boards within a time budget. Oldest-first
// (stale_ats_boards orders by max(last_seen_at) asc) so the boards closest to
// the 60-day cliff are always handled — guaranteeing that with even a small
// daily budget no still-listed board ages out (1.1k boards / 60 days ≈ 19
// boards/day to stay ahead).
export async function refreshStaleATSBoards(
  supabase: AdminSupabase,
  opts: { budgetMs?: number; maxBoards?: number; discover?: number } = {},
): Promise<ATSRefreshResult> {
  const budgetMs = opts.budgetMs ?? 45_000;
  const maxBoards = opts.maxBoards ?? 150;
  const startedAt = Date.now();
  const res: ATSRefreshResult = {
    boardsConsidered: 0, boardsRefreshed: 0, added: 0, reactivated: 0, removed: 0, errors: 0, timedOut: false,
  };
  const lock = await acquireCronLock(supabase, ATS_REFRESH_LOCK, ATS_REFRESH_LOCK_TTL_SECONDS);
  if (lock.error) {
    res.error = `ATS refresh lock unavailable: ${lock.error}`;
    logError({ event: 'ats_refresh.lock_failed', error: lock.error });
    return res;
  }
  if (!lock.handle) {
    res.skipped = true;
    logInfo({ event: 'ats_refresh.skipped', reason: 'lock_held' });
    return res;
  }

  try {
    const { data: boards, error } = await supabase.rpc('stale_ats_boards', { p_limit: maxBoards });
    if (error) {
    // logError, not logWarn: with no board list there is nothing to refresh,
    // so every ATS posting keeps ageing towards the 60-day staleness cliff
    // until this is fixed. That is an outage of the sweep, not a hiccup.
    logError({ event: 'ats_refresh.rpc_failed', error: error.message });
    res.error = `stale_ats_boards RPC failed: ${error.message}`;
      return res;
    }
    // New boards first, a couple per run: Greenhouse, Lever and Ashby boards
    // that our aggregator jobs link to but no refresh has read. Once read, a
    // board is checked or backed off and leaves that list. Optional: without
    // the list (database not updated yet) the run carries on as before.
    let found: Array<{ source_url: string }> = [];
    if (opts.discover && opts.discover > 0) {
      const discovered = await supabase.rpc('discovered_ats_boards', { p_limit: opts.discover });
      if (discovered.error) logWarn({ event: 'ats_refresh.discovery_failed', error: discovered.error.message });
      else found = (discovered.data ?? []) as Array<{ source_url: string }>;
    }
    const stale = (boards ?? []) as Array<{ source_url: string }>;
    const list = [...found, ...stale.filter(b => !found.some(f => f.source_url === b.source_url))];
    res.boardsConsidered = list.length;
    res.discovered = found.length;

    for (const board of list) {
      if (startedAt + budgetMs - Date.now() < BOARD_START_HEADROOM_MS) { res.timedOut = true; break; }
    const parsed = parseATSApiUrl(board.source_url);
    if (!parsed) continue;
    try {
      const fetched = await fetchATSJobs(parsed.platform, parsed.slug, board.source_url);
      if (fetched.error) {
        res.errors++;
        logWarn({ event: 'ats_refresh.board_fetch_failed', platform: parsed.platform, slug: parsed.slug, error: fetched.error });
        // A removed board often remains the oldest in the database. Without
        // a retry delay it consumes the same slice of every daily run. Only
        // 404/410 are treated as confirmed removal; transient failures retry
        // on the next run.
        const gone = GONE.test(fetched.error);
        // Gone last week and still gone: the employer has closed the board.
        if (gone && await wasGoneBefore(supabase, board.source_url)) {
          const closed = await syncATSSnapshot(supabase, board.source_url, [], true, `ats:${parsed.platform}/${parsed.slug}`);
          res.removed += closed.removed;
          res.errors += closed.errors;
        }
        await backoffBoard(supabase, board.source_url, fetched.error, gone ? 7 : 1);
        continue;
      }

      const boardErrorsBefore = res.errors;
      const rows = dedupeByApplyUrl(fetched.jobs.map(toJobRow).filter(r => !!r.apply_url));
      const snapshot = await syncATSSnapshot(
        supabase,
        board.source_url,
        rows,
        fetched.complete === true,
        `ats:${parsed.platform}/${parsed.slug}`,
        fetched.openUrls,
      );
      res.reactivated += snapshot.reactivated;
      res.removed += snapshot.removed;
      res.errors += snapshot.errors;

      // Insert genuinely-new postings (ON CONFLICT DO NOTHING).
      for (let i = 0; i < rows.length; i += INSERT_CHUNK) {
        const { data, error: insErr } = await supabase
          .from('jobs')
          .upsert(rows.slice(i, i + INSERT_CHUNK), { onConflict: 'apply_url', ignoreDuplicates: true })
          .select('id');
        if (insErr) {
          res.errors++;
          logWarn({ event: 'ats_refresh.insert_failed', source_url: board.source_url, error: insErr.message });
          continue;
        }
        res.added += data?.length ?? 0;
      }
      await fillDescriptions(supabase, board.source_url, parsed);
      res.boardsRefreshed++;
      if (res.errors > boardErrorsBefore) {
        // Partial DB writes get an early retry; they are not a completed board.
        await backoffBoard(supabase, board.source_url, 'Partial ATS snapshot/database failure', 1 / 24);
        continue;
      }
      const checkedAt = Date.now();
      const { error: checkpointError } = await supabase.from('ats_board_checks').upsert({
        source_url: board.source_url,
        checked_at: new Date(checkedAt).toISOString(),
        // Partial providers retry sooner; an empty complete board is still a
        // successful check and must leave the queue for the rest of the day.
        next_check_at: new Date(checkedAt + (fetched.complete === true ? 24 : 1) * 3_600_000).toISOString(),
      }, { onConflict: 'source_url' });
      if (checkpointError) {
        res.errors++;
        logWarn({ event: 'ats_refresh.checkpoint_failed', source_url: board.source_url, error: checkpointError.message });
      }
      const { error: clearError } = await supabase
        .from('ats_board_backoff').delete().eq('source_url', board.source_url);
      if (clearError) {
        res.errors++;
        logWarn({ event: 'ats_refresh.backoff_clear_failed', source_url: board.source_url, error: clearError.message });
      }
    } catch (err: any) {
      res.errors++;
      const message = err?.message ?? String(err);
      logWarn({ event: 'ats_refresh.board_failed', source_url: board.source_url, error: message });
      await backoffBoard(supabase, board.source_url, message, GONE.test(message) ? 7 : 1);
    }
    }

    logInfo({ event: 'ats_refresh.done', ...res, elapsedMs: Date.now() - startedAt });
    return res;
  } finally {
    await releaseCronLock(supabase, lock.handle);
  }
}

const GONE = /\b(?:404|410)\b/;

async function wasGoneBefore(supabase: AdminSupabase, sourceUrl: string): Promise<boolean> {
  const { data } = await supabase.from('ats_board_backoff').select('last_error').eq('source_url', sourceUrl).maybeSingle();
  return GONE.test(data?.last_error ?? '');
}

const DESCRIPTIONS_PER_VISIT = 40;

/** SmartRecruiters and Workable list their jobs without text. Read it for the
 *  jobs that have none, a few on each visit. */
async function fillDescriptions(
  supabase: AdminSupabase,
  sourceUrl: string,
  { platform, slug }: { platform: ATSPlatform; slug: string },
): Promise<void> {
  if (platform !== 'smartrecruiters' && platform !== 'workable') return;
  const { data } = await supabase.from('jobs').select('id, apply_url')
    .eq('source', 'api').eq('source_url', sourceUrl).eq('is_active', true).eq('description', '')
    .order('last_seen_at', { ascending: false }).limit(DESCRIPTIONS_PER_VISIT);
  for (let i = 0; i < (data ?? []).length; i += 5) {
    await Promise.all(data!.slice(i, i + 5).map(async row => {
      const description = await fetchATSDescription(platform, slug, row.apply_url).catch(() => '');
      if (description) await supabase.from('jobs').update({ description, ...detectScam({ description }) }).eq('id', row.id);
    }));
  }
}

async function backoffBoard(
  supabase: AdminSupabase,
  sourceUrl: string,
  message: string,
  days: number,
): Promise<void> {
  const { error } = await supabase.from('ats_board_backoff').upsert({
    source_url: sourceUrl,
    retry_after: new Date(Date.now() + days * 86_400_000).toISOString(),
    last_failed_at: new Date().toISOString(),
    last_error: message.slice(0, 500),
  }, { onConflict: 'source_url' });
  if (error) logWarn({ event: 'ats_refresh.backoff_failed', source_url: sourceUrl, error: error.message });
}
