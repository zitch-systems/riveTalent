// app/api/health/route.ts — for an uptime monitor: 200 while the site can read
// its jobs, 503 when it can't. Reads one row by index, with the server's own
// access like every page: visitors have none to the jobs table.
import { NextResponse } from 'next/server';
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import { logError } from '@/lib/log';

export const dynamic = 'force-dynamic';
export const maxDuration = 10;

export async function GET() {
  let problem: string | undefined;
  try {
    const { data, error } = await createAdminSupabaseClient().from('jobs').select('id').eq('is_active', true)
      .order('posted_at', { ascending: false }).limit(1).abortSignal(AbortSignal.timeout(4000));
    problem = error?.message ?? (data?.length ? undefined : 'no visible job');
  } catch (err) {
    problem = err instanceof Error ? err.message : String(err);
  }
  if (problem) logError({ event: 'health.failed', error: problem });
  return NextResponse.json({ ok: !problem }, {
    status: problem ? 503 : 200,
    headers: { 'Cache-Control': 'no-store' },
  });
}
