import type { createAdminSupabaseClient } from '@/lib/supabase/server';
import { batchByLength } from '@/lib/jobs-last-seen';
import { logWarn } from '@/lib/log';

type AdminSupabase = ReturnType<typeof createAdminSupabaseClient>;

/** What an import says about jobs we already have, where older rules got them wrong. */
export async function repairSavedJobs(
  supabase: AdminSupabase,
  rows: Array<Record<string, any>>,
  boardUrl?: string,
): Promise<void> {
  await showCleanJobs(supabase, rows, boardUrl);
  await sortSavedJobs(supabase, rows);
}

// Where a job lands when nothing says better. "entry" is a level older imports
// stored as the type of an internship.
const UNSORTED = { category: ['other'], type: ['full-time', 'entry'] };

/** Give saved jobs still in one of those the category and type their title names today. */
export async function sortSavedJobs(supabase: AdminSupabase, rows: Array<Record<string, any>>): Promise<void> {
  for (const [column, unsorted] of Object.entries(UNSORTED)) {
    const groups = new Map<string, string[]>();
    for (const row of rows) {
      const value = row[column];
      if (!value || !row.apply_url || unsorted.includes(value)) continue;
      groups.set(value, [...(groups.get(value) ?? []), row.apply_url]);
    }
    for (const [value, urls] of groups) for (const batch of batchByLength(urls, 40)) {
      const { error } = await supabase.from('jobs').update({ [column]: value })
        .in('apply_url', batch).in(column, unsorted);
      if (error) logWarn({ event: 'sort_saved_jobs.failed', column, error: error.message });
    }
  }
}

/**
 * Show jobs again that an older scam rule hid by mistake. An import does not
 * change the flag of a job we already have, so a corrected rule would only help
 * new jobs. `rows` are screened with today's rules. A job listed without its
 * text was not really screened, and one an admin removed is not ours to show:
 * both keep their flag.
 */
export async function showCleanJobs(
  supabase: AdminSupabase,
  rows: Array<Record<string, any>>,
  boardUrl?: string,
): Promise<void> {
  let urls: string[] = rows
    .filter(row => row.flagged === false && row.description && row.apply_url)
    .map(row => row.apply_url);
  if (!urls.length) return;

  // Most boards have nothing hidden: one question then, not one per 40 jobs.
  if (boardUrl) {
    const { data, error } = await supabase.from('jobs').select('apply_url')
      .eq('source', 'api').eq('source_url', boardUrl).eq('flagged', true);
    if (error) logWarn({ event: 'unflag.read_failed', board: boardUrl, error: error.message });
    const hidden = new Set((data ?? []).map(row => row.apply_url));
    urls = urls.filter(url => hidden.has(url));
  }

  for (const batch of batchByLength(urls, 40)) {
    const { error } = await supabase.from('jobs').update({ flagged: false, flagged_reason: null })
      .in('apply_url', batch).eq('flagged', true).not('flagged_reason', 'like', 'admin_removed%');
    if (error) logWarn({ event: 'unflag.failed', board: boardUrl ?? null, error: error.message });
  }
}
