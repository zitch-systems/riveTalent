// lib/jobs/hiring-filter.ts — the "Open to people in…" filter and the guard
// that keeps pages working before the database update that adds the hiring
// columns has run.
import { unstable_cache } from 'next/cache';
import { createAdminSupabaseClient } from '@/lib/supabase/server';

/** Columns a job card needs for the hiring answer. */
export const HIRING_COLUMNS = 'hiring_scope,hiring_countries,hiring_label';

/** Jobs open worldwide, or that name this country (directly or through a region). */
export function applyOpenToFilter<Q extends { or(filter: string): Q }>(query: Q, code: string | null | undefined): Q {
  if (!code || !/^[A-Z]{2}$/.test(code)) return query;
  return query.or(`hiring_scope.eq.worldwide,hiring_countries.cs.{${code}}`);
}

/** Postgres and PostgREST codes for a column that does not exist yet. */
export function isMissingColumn(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  return error.code === '42703' || error.code === 'PGRST204' || /column .*hiring_.* does not exist/i.test(error.message ?? '');
}

async function checkHiringColumns(): Promise<boolean> {
  try {
    const { error } = await createAdminSupabaseClient().from('jobs').select('hiring_scope').limit(1);
    // Only a missing column turns the feature off; a slow or failed read does not.
    return !isMissingColumn(error);
  } catch {
    return true;
  }
}

/** True once the hiring columns exist. Checked at most every ten minutes. */
export const hiringColumnsReady = unstable_cache(checkHiringColumns, ['hiring-columns-ready-v1'], { revalidate: 600 });
