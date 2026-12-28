// app/api/admin/health/route.ts — what the admin overview shows about imports
// and database updates. Reads small tables only, never public.jobs.
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin/auth';
import { DB_FUNCTIONS, missingDbFunctions } from '@/lib/db-functions';
import { logError } from '@/lib/log';
import { createAdminSupabaseClient } from '@/lib/supabase/server';

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.res;

  const db = createAdminSupabaseClient();
  const [functions, feeds, boards, paused] = await Promise.allSettled([
    missingDbFunctions(),
    db.from('job_sources').select('status, last_sync_at').in('status', ['active', 'error']).throwOnError(),
    db.from('ats_board_checks').select('checked_at').order('checked_at', { ascending: false }).limit(1).throwOnError(),
    db.from('ats_board_backoff').select('source_url', { count: 'exact', head: true })
      .gt('retry_after', new Date().toISOString()).throwOnError(),
  ]);
  for (const result of [functions, feeds, boards, paused]) {
    if (result.status === 'rejected') logError({ event: 'admin.health.read_failed', error: String(result.reason?.message ?? result.reason) });
  }

  // null: this part could not be read.
  return NextResponse.json({
    missing: functions.status === 'fulfilled'
      ? [...new Set(functions.value.map(name => DB_FUNCTIONS[name]))] : null,
    feeds: feeds.status === 'fulfilled' ? {
      last: feeds.value.data.map(row => row.last_sync_at).filter(Boolean).sort().at(-1) ?? null,
      failing: feeds.value.data.filter(row => row.status === 'error').length,
      total: feeds.value.data.length,
    } : null,
    boards: boards.status === 'fulfilled' && paused.status === 'fulfilled' ? {
      last: boards.value.data[0]?.checked_at ?? null,
      failing: paused.value.count ?? 0,
    } : null,
    errorReports: !!process.env.ERROR_REPORT_URL,
  }, { headers: { 'Cache-Control': 'no-store' } });
}
