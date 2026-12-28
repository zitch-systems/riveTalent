// lib/mcp/jobs.ts — the database reads behind /mcp. Server-only: it uses the
// service-role client.
//
// The search follows the public jobs page (app/jobs/(list)/page.tsx) as an
// anonymous visitor sees it. The employer's name is read only to keep it out of
// the answer, and apply links and emails are never selected.
import { unstable_cache } from 'next/cache';
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import { notExpired, NOT_FLAGGED } from '@/lib/jobs-visibility';
import { applyWorkplaceFilter } from '@/lib/jobs/workplace-filter';
import { applyTextSearch, searchNamesEmployer, searchText } from '@/lib/jobs/text-search';
import { applyOpenToFilter, hiringColumnsReady } from '@/lib/jobs/hiring-filter';
import { openToCode } from '@/lib/jobs/hiring-countries';
import { publicJobTitle, scrubCompanyIdentity } from '@/lib/jobs/company-mask';
import { plainLine } from '@/lib/job-description';
import type { HiringIndexSnapshot, SearchJobsParams, SearchJobsResult } from '@/lib/mcp/server';

const COLUMNS = 'id,title,company,location,workplace_type,posted_at';

// Throws on a failed read, so unstable_cache never keeps one.
async function queryJobs(p: SearchJobsParams, hiringReady: boolean): Promise<SearchJobsResult> {
  const text = searchText(p.query);
  const columns: string = hiringReady ? `${COLUMNS},hiring_scope,hiring_label` : COLUMNS;
  let query = createAdminSupabaseClient()
    .from('jobs')
    .select(columns, { count: 'exact' })
    .eq('is_active', true)
    .or(notExpired())
    .or(NOT_FLAGGED);
  if (p.category) query = query.eq('category', p.category);
  if (p.level) query = query.eq('level', p.level);
  query = applyWorkplaceFilter(query, p.workplace === 'any' ? 'all' : p.workplace);
  query = applyTextSearch(query, text, false);
  if (hiringReady) query = applyOpenToFilter(query, openToCode(p.openTo));

  const { data, count, error } = await query
    .order('featured', { ascending: false })
    .order('posted_at', { ascending: false })
    .range(0, p.limit - 1);
  if (error) throw new Error(error.message);

  const found: any[] = data ?? [];
  const jobs = found
    .filter(j => !searchNamesEmployer(text, j.company))
    .map(j => ({
      id: String(j.id),
      title: publicJobTitle(j.title ?? '', j.company),
      location: scrubCompanyIdentity(plainLine(j.location ?? ''), j.company) || null,
      workplace: j.workplace_type ?? null,
      hiringScope: j.hiring_scope ?? null,
      hiringLabel: j.hiring_label ?? null,
      postedAt: j.posted_at ?? null,
    }));
  return {
    total: (count ?? found.length) - (found.length - jobs.length),
    jobs,
    countryFilterAvailable: hiringReady,
  };
}

const queryJobsCached = unstable_cache(queryJobs, ['mcp-search-jobs-v1'], { revalidate: 60, tags: ['jobs'] });

export async function searchJobs(params: SearchJobsParams): Promise<SearchJobsResult> {
  return queryJobsCached(params, await hiringColumnsReady());
}

async function readHiringIndex(): Promise<HiringIndexSnapshot | null> {
  const { data, error } = await createAdminSupabaseClient()
    .from('hiring_index_snapshots')
    .select('month,stats,updated_at')
    .order('month', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    // The table arrives with a database update that may not have run yet.
    if (error.code === '42P01' || error.code === 'PGRST205') return null;
    throw new Error(error.message);
  }
  return data ? { month: data.month, stats: data.stats, updatedAt: data.updated_at ?? null } : null;
}

export const getHiringIndex = unstable_cache(readHiringIndex, ['mcp-hiring-index-v1'], { revalidate: 3600 });
