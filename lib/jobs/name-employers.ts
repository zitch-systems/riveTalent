import type { createAdminSupabaseClient } from '@/lib/supabase/server';
import { batchByLength } from '@/lib/jobs-last-seen';
import { UNNAMED_COMPANY } from '@/lib/jobs/company-mask';
import { logWarn } from '@/lib/log';

type AdminSupabase = ReturnType<typeof createAdminSupabaseClient>;

/**
 * Give jobs without an employer the one the feed names today. An import skips
 * jobs we already have, so those saved before feedJobToDbRow read the employer,
 * the place and "Remote" from the title would keep the wrong ones.
 */
export async function nameEmployers(supabase: AdminSupabase, rows: Array<Record<string, any>>): Promise<void> {
  const named = new Map(rows
    .filter(row => row.company !== UNNAMED_COMPANY)
    .map(({ apply_url, title, company, location, remote }) => [apply_url as string, { apply_url, title, company, location, remote }]));

  for (const batch of batchByLength([...named.keys()], 40)) {
    const { data, error } = await supabase.from('jobs').select('apply_url')
      .in('apply_url', batch).eq('company', UNNAMED_COMPANY);
    const fixed = (data ?? []).map(job => named.get(job.apply_url)!);
    const failed = error ?? (fixed.length
      ? (await supabase.from('jobs').upsert(fixed, { onConflict: 'apply_url' })).error
      : null);
    if (failed) logWarn({ event: 'name_employers.failed', error: failed.message });
  }
}
