// Server-side data fetching for the Deep Ocean landing.
//
// PAYWALL INVARIANT (mirrors FeaturedJobs.tsx): this module runs on the
// server and feeds client islands whose props serialize into the public
// RSC/Flight payload. We therefore SELECT only "safe" columns and never
// surface apply_url / apply_email. Every consumer links to /jobs/[id],
// where the gated detail page re-adds apply links for paid users.
//
// Pure/client-safe helpers + the LandingJob type live in ./helpers and are
// re-exported here so server components can import everything from one place;
// the client island Listings.tsx imports them from ./helpers directly to keep
// this server-only module out of the browser bundle.
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import { notExpired, NOT_FLAGGED } from '@/lib/jobs-visibility';
import { toPublicLandingJob, type LandingJob } from './helpers';

export * from './helpers';

// Columns that are safe to ship to the public payload. Deliberately
// excludes apply_url / apply_email / description.
const SAFE_COLUMNS =
  'id,title,company,location,category,type,salary_min,salary_max,currency,posted_at,created_at,featured,workplace_type,remote,relocation_supported';

// Fetch the freshest visible jobs once; all landing sections share the result.
export async function fetchLandingJobs(limit = 6): Promise<LandingJob[] | null> {
  try {
    const supabase = createAdminSupabaseClient();
    const { data, error } = await supabase
      .from('jobs')
      .select(SAFE_COLUMNS)
      .eq('is_active', true)
      .or(notExpired())
      .or(NOT_FLAGGED)
      .eq('workplace_type', 'remote')
      .order('posted_at', { ascending: false, nullsFirst: false })
      .limit(limit);
    if (error) return null;
    return (data ?? []).map(toPublicLandingJob);
  } catch {
    return null;
  }
}
