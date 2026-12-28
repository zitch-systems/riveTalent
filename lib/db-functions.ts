// Every database function the code calls, and what stops working without it.
// Merging a migration does not run it on the live database, so the admin
// overview compares this list with what the database really has.
// db-functions.test.ts keeps the list complete.
export const DB_FUNCTIONS: Record<string, string> = {
  acquire_cron_lock:              'scheduled jobs',
  admin_companies_aggregate:      'the company list in admin',
  admin_restore_entitlement:      'one-step restoring of a paid plan',
  agent_commission_admin_summary: 'the agents page in admin',
  agent_commission_plan_breakdown: 'the agent dashboard',
  agent_commission_summary:       'the agent dashboard',
  apply_job_ai_checks:            'saving what the AI check read in job ads',
  apply_job_hiring:               'saving where each job hires from',
  archive_stale_jobs:             'closing jobs no source lists any more',
  claim_push_token:               'moving phone notifications to the account that is signed in',
  companies_aggregate:            'the company directory',
  consume_rate_limit:             'shared usage limits',
  dedupe_jobs:                    'removing duplicate jobs',
  discovered_ats_boards:          'finding new company boards in job links',
  expire_subscriptions:           'ending plans that ran out',
  fulfill_paystack_charge:        'giving access after a payment',
  hiring_index_stats:             'the Remote Hiring Index',
  increment_applications:         'application counts',
  job_apply_channel:              'apply links in the mobile app',
  jobs_ai_queue:                  'the AI check of job ads',
  jobs_hiring_backlog:            'working out where each job hires from',
  record_referral_commission:     'recording agent commission',
  release_owned_cron_lock:        'scheduled jobs',
  retire_missing_ats_jobs:        'closing jobs that left a company board',
  reverse_paystack_charge:        'ending access after a refund',
  search_jobs:                    'job search for Pro members',
  search_jobs_count:              'job search for Pro members',
  search_jobs_public:             'job search',
  search_jobs_public_count:       'job search',
  search_jobs_trgm:               'job search with a typing mistake, for Pro members',
  search_jobs_trgm_count:         'job search with a typing mistake, for Pro members',
  search_jobs_trgm_public:        'job search with a typing mistake',
  search_jobs_trgm_public_count:  'job search with a typing mistake',
  stale_ats_boards:               'refreshing company boards',
  update_ats_metadata:            'updating jobs from company boards',
  verify_admin_2fa_code:          'the admin sign-in code',
};

/** The functions of the list that the database does not have. */
export async function missingDbFunctions(): Promise<string[]> {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  // The API describes itself at its root, with a path for each function.
  const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`API description answered ${res.status}`);
  const { paths } = await res.json() as { paths: Record<string, unknown> };
  return Object.keys(DB_FUNCTIONS).filter(name => !(`/rpc/${name}` in paths));
}
