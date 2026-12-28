// Server-side data for the landing page and About.
//
// PAYWALL INVARIANT: this module runs on the server and feeds client islands
// whose props serialize into the public RSC/Flight payload. We therefore
// SELECT only "safe" columns and never surface apply_url / apply_email. Every
// consumer links to /jobs/[id], where the gated detail page re-adds apply
// links for paid users.
//
// Pure/client-safe helpers + the LandingJob type live in ./helpers and are
// re-exported here so server components can import everything from one place.
import { unstable_cache } from 'next/cache';
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import { notExpired, NOT_FLAGGED } from '@/lib/jobs-visibility';
import { retryStatementTimeout } from '@/lib/jobs/read-retry';
import { applyWorkplaceFilter } from '@/lib/jobs/workplace-filter';
import { onePerEmployer, toPublicLandingJob, type LandingJob } from './helpers';

export * from './helpers';

// Columns that are safe to ship to the public payload. Deliberately
// excludes apply_url / apply_email / description.
const SAFE_COLUMNS =
  'id,title,company,location,category,type,salary_min,salary_max,currency,posted_at,created_at,featured,workplace_type,remote,relocation_supported';

const REFRESH_SOON = unstable_cache(async () => null, ['landing-refresh-soon'], { revalidate: 60 });

/**
 * On the live site a failed read throws, so Next.js keeps the last good page.
 * A build has no earlier page to keep: it carries on with `fallback`, and the
 * page refreshes a minute after it goes live instead of an hour.
 */
async function read<T>(what: string, fallback: T, query: () => Promise<T>): Promise<T> {
  try {
    return await query();
  } catch (error) {
    if (process.env.NEXT_PHASE !== 'phase-production-build') throw error;
    console.warn(`[landing] built without ${what}:`, error instanceof Error ? error.message : error);
    await REFRESH_SOON();
    return fallback;
  }
}

// "Remote" is the filter /jobs opens on, so these numbers match its own.
function remoteJobs(columns: string, options?: { count: 'exact'; head: true }) {
  const visible = createAdminSupabaseClient()
    .from('jobs')
    .select(columns, options)
    .eq('is_active', true)
    .or(notExpired())
    .or(NOT_FLAGGED);
  return applyWorkplaceFilter(visible, 'remote');
}

async function count(category?: string): Promise<number> {
  const { count: total, error } = await retryStatementTimeout(() => {
    const query = remoteJobs('id', { count: 'exact', head: true });
    return category ? query.eq('category', category) : query;
  });
  if (error || total === null) throw new Error(error?.message || 'no count returned');
  return total;
}

/** The newest visible remote roles, at most one per employer. */
export function fetchLandingJobs(limit = 80): Promise<LandingJob[]> {
  return read('jobs', [], async () => {
    const { data, error } = await retryStatementTimeout(() => remoteJobs(SAFE_COLUMNS)
      .order('featured', { ascending: false })
      .order('posted_at', { ascending: false })
      .limit(limit));
    if (error || !data) throw new Error(error?.message || 'no rows returned');
    return onePerEmployer(data as any[]).map(toPublicLandingJob);
  });
}

/** The newest remote roles whose source gives no place but "Remote". */
export function fetchBareRemoteJobs(limit = 40): Promise<LandingJob[]> {
  return read('jobs without a country', [], async () => {
    const { data, error } = await retryStatementTimeout(() => remoteJobs(SAFE_COLUMNS)
      .eq('location', 'Remote')
      .order('posted_at', { ascending: false })
      .limit(limit));
    if (error || !data) throw new Error(error?.message || 'no rows returned');
    return onePerEmployer(data as any[]).map(toPublicLandingJob);
  });
}

/** How many remote roles are open: the number /jobs opens on. The pages leave
 *  the number out when it is 0. */
export function fetchRemoteTotal(): Promise<number> {
  return read('the job count', 0, () => count());
}

/** Open remote roles per category: the number /jobs?category= opens on. Empty
 *  when the counts are missing, and the tiles then show no number. */
export function fetchCategoryCounts(slugs: string[]): Promise<Record<string, number>> {
  return read('category counts', {}, async () =>
    Object.fromEntries(await Promise.all(slugs.map(async slug => [slug, await count(slug)] as const))));
}
