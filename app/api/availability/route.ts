import { createAdminSupabaseClient } from '@/lib/supabase/server';

// A single anonymous status, never a row, count or upstream error. Cache at
// the edge so visits to the account forms don't each cause a database read.
export async function GET() {
  let available = false;
  try {
    const { error } = await createAdminSupabaseClient()
      .from('jobs').select('id', { head: true }).limit(1)
      .abortSignal(AbortSignal.timeout(3500));
    available = !error;
  } catch {
    // Missing configuration or connection failure.
  }
  return Response.json({ available }, {
    headers: { 'Cache-Control': 'public, max-age=0, s-maxage=30' },
  });
}
