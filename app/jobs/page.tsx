import { applyWorkplaceFilter, parseWorkplace, WORKPLACE_OPTIONS, type WorkplaceFilter } from '@/lib/jobs/workplace-filter';
// app/jobs/page.tsx — Jobs listing (Server Component).
//
// Previously the entire page was `'use client'`, which meant AI/non-JS
// crawlers (Bing, Perplexity, ClaudeBot, GPTBot) and Google's freshness
// reads saw only the loading skeleton. Now the page renders the first
// page of jobs + a JobPosting ItemList JSON-LD server-side, while the
// filter UI lives in a JobsFiltersBar client island that updates the URL
// (which re-runs this server fetch).
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { unstable_cache } from 'next/cache';
import { ChevronLeft, ChevronRight, MapPin } from 'lucide-react';
import { createAdminSupabaseClient, createServerSupabaseClient } from '@/lib/supabase/server';
import { notExpired, NOT_FLAGGED } from '@/lib/jobs-visibility';
import { getRequesterPlan, canSeePaidFields, canSeeCompanyName } from '@/lib/auth/requester-plan';
import { REGION_TERMS } from '@/lib/jobs/region-terms';
import { HIDDEN_COMPANY_LABEL, scrubCompanyIdentity } from '@/lib/jobs/company-mask';
import { cn, CATEGORY_META } from '@/lib/utils';
import { JobCard } from '@/components/jobs/JobCard';
import { JobsFiltersBar, ClearAllButton } from '@/components/jobs/JobsFiltersBar';
import { Badge, Card, Container, EmptyState, Eyebrow } from '@/components/ui/primitives';
import { buttonVariants } from '@/components/ui/Button';
import { SearchArt, UnlinkedArt } from '@/components/brand/Illustrations';
import type { Job, JobCategory } from '@/lib/types';

// This page renders dynamically (the plan check reads cookies, and
// searchParams force request-time rendering anyway), so a page-level
// `revalidate` export never applied here. The 60s caching that comment
// intended now actually exists: queryJobsListing below is wrapped in
// unstable_cache, so the expensive count/list queries run at most once
// per minute per filter combination instead of on every request.
//
// Same reason as /api/jobs/route.ts: count('exact') over 81k rows
// with OR-IS-NULL visibility filters + the remote-on ILIKE chain
// seq-scans in ~6-8 s. Default 10 s Vercel lambda timeout would tip
// cold renders into "0 jobs found" empty state. 30 s gives the
// service-role 60 s timeout room to land (now only paid on cache miss).
export const maxDuration = 30;

// Listing is heavily filterable; the noindex on faceted permutations is
// enforced via robots.ts (Disallow /jobs?*). The canonical surface for
// indexing is /jobs/category|skill|country|...|[slug].
// Single source of metadata for /jobs. (app/jobs/layout.tsx intentionally
// exports none — two metadata exports on the same segment silently
// override each other field-by-field and had drifted out of sync.)
export const metadata: Metadata = {
  title: 'Browse Remote Jobs — Engineering, Design, Marketing & More',
  description: 'Search remote jobs across engineering, design, product, marketing, finance and operations. Filter by role, country, timezone and salary. Browse free.',
  keywords: ['remote jobs', 'work from home jobs', 'remote jobs Nigeria', 'remote jobs Africa', 'online jobs', 'telecommute jobs', 'remote engineering jobs', 'remote design jobs'],
  alternates: { canonical: 'https://www.rivetalent.com/jobs' },
  openGraph: {
    title: 'Browse Remote Jobs | RiveTalent AI',
    description: 'Filter remote roles by category, country, timezone and salary. Updated daily.',
    url: 'https://www.rivetalent.com/jobs',
    images: [{ url: '/api/og', width: 1200, height: 630 }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Browse Remote Jobs | RiveTalent AI',
    description: 'Search remote jobs — engineering, design, marketing and more. Filter by country, timezone, salary. Browse free.',
  },
};

const JOBS_PER_PAGE = 24;

// Cards need summaries, not full descriptions, requirement arrays or search
// vectors. Those remain on the detail page. Keep paid channels conditional.
const JOB_CARD_COLUMNS =
  'id,title,company,company_id,logo,category,type,level,location,timezone,' +
  'salary_min,salary_max,currency,salary_text,workplace_type,relocation_supported,visa_sponsorship,' +
  'remote,featured,is_new,source,source_url,posted_at,expires_at,created_at';

interface SearchParams {
  q?:           string;
  category?:    string;
  type?:        string;
  level?:       string;
  salary?:      string;
  timezone?:    string;
  posted?:      string;
  remote?:      string;
  workplace?:   string;
  region?:      string;
  country?:     string;
  sort?:        string;
  page?:        string;
}

function transform(j: any, seePaid: boolean, seeCompany: boolean): Job {
  const scrub = (text: string): string =>
    seeCompany ? text : scrubCompanyIdentity(text, j.company);
  return {
    id:           j.id,
    title:        scrub(j.title ?? ''),
    company:      seeCompany ? j.company : HIDDEN_COMPANY_LABEL,
    companyId:    seeCompany ? (j.company_id ?? undefined) : undefined,
    logo:         seeCompany ? (j.logo ?? (j.company?.[0]?.toUpperCase() ?? '?')) : '?',
    category:     j.category ?? 'other',
    type:         j.type ?? 'full-time',
    level:        j.level ?? 'mid',
    salaryText: j.salary_text ?? undefined,
    workplaceType: j.workplace_type ?? 'unknown',
    relocationSupported: j.relocation_supported === true,
    visaSponsorship: j.visa_sponsorship === true,
    salaryMin:    j.salary_min ?? undefined,
    salaryMax:    j.salary_max ?? undefined,
    currency:     j.currency ?? 'USD',
    location:     j.location ?? 'Location not specified',
    timezone:     j.timezone ?? undefined,
    description:  '',
    // Off-site apply channel gated by plan — see lib/auth/requester-plan.
    // Free + anon: stripped (the Apply button on JobCard shows the
    // Subscribe paywall instead of redirecting).
    applyUrl:     seePaid ? (j.apply_url   ?? undefined) : undefined,
    applyEmail:   seePaid ? (j.apply_email ?? undefined) : undefined,
    posted:       j.posted_at ?? j.created_at ?? new Date().toISOString(),
    expires:      j.expires_at ?? undefined,
    featured:     j.featured ?? false,
    isNew:        j.is_new ?? false,
    source:       j.source ?? 'manual',
    sourceUrl:    seeCompany ? (j.source_url ?? undefined) : undefined,
    remote:       j.remote ?? true,
  };
}

interface FetchJobsResult {
  jobs:  Job[];
  total: number;
  page:  number;
  pages: number;
  error?: boolean;
  outOfRange?: boolean;
}

// Every input that influences the listing query, defaults applied. Built
// with a fixed literal key order so the object JSON-serialises stably —
// it doubles as the unstable_cache key for queryJobsListing.
interface ListingParams {
  q: string; category: string; type: string; level: string;
  salary: string; timezone: string; posted: string;
  workplace: WorkplaceFilter; region: string; country: string;
  sort: string; page: number;
}

function normalizeParams(sp: SearchParams): ListingParams {
  return {
    q:          sp.q        ?? '',
    category:   sp.category ?? '',
    type:       sp.type     ?? '',
    level:      sp.level    ?? '',
    salary:     sp.salary   ?? '',
    timezone:   sp.timezone ?? '',
    posted:     sp.posted   ?? '',
    workplace: parseWorkplace(sp.workplace, sp.remote === 'false' ? 'all' : 'remote'),
    region:     sp.region   ?? '',
    country:    sp.country  ?? '',
    sort:       sp.sort     ?? 'newest',
    page:       Math.max(1, parseInt(sp.page ?? '1', 10) || 1),
  };
}

// Carries a degraded-but-renderable result out of queryJobsListing via
// throw: unstable_cache only memoises clean returns, so a transient DB
// failure renders its error state once instead of being cached as "0 jobs
// found" for a full minute of traffic.
class ListingQueryError extends Error {
  constructor(public readonly result: FetchJobsResult) {
    super('jobs listing query failed');
  }
}

// The actual Supabase work. MUST stay free of cookies()/headers() — it runs
// inside unstable_cache. Reads exclusively via the admin (service-role)
// client: anon's 3s / authenticated's 8s statement_timeout was hitting for
// FTS over 60k rows; service_role gets 60s. Paywall is enforced at the
// SELECT-column list: anon/free get SAFE_JOB_COLUMNS (no apply_url/
// apply_email), paid get '*' — `seePaid` is part of the cache key, so the
// two variants never cross.
async function queryJobsListing(p: ListingParams, seePaid: boolean, seeCompany: boolean): Promise<FetchJobsResult> {
  const { q, category, type, level, salary, timezone, posted, workplace, region, country, sort, page } = p;
  const supabase = createAdminSupabaseClient();
  const cols = seePaid ? `${JOB_CARD_COLUMNS},apply_url,apply_email` : JOB_CARD_COLUMNS;

  // Use one indexed query for search, workplace filters, count and pagination.
  const safeQ = q.replace(/[\\"]/g, ' ').trim().slice(0, 200);
  let query = supabase
    .from('jobs')
    .select(cols, { count: 'exact' })
    .eq('is_active', true)
    .or(notExpired())
    .or(NOT_FLAGGED);
  if (category && category !== 'all') query = query.eq('category', category);
  if (type)  query = query.eq('type', type);
  if (level) query = query.eq('level', level);
  query = applyWorkplaceFilter(query, workplace);
  if (safeQ) query = query.textSearch('search_vector', safeQ, { type: 'websearch', config: 'english' });
  const locFilter = country || region;
  if (locFilter && REGION_TERMS[locFilter]) {
    query = query.or(REGION_TERMS[locFilter].map(t => `location.ilike.%${t}%`).join(','));
  } else if (locFilter) {
    const safe = locFilter.replace(/[\\%_]/g, '\\$&').slice(0, 100);
    query = query.ilike('location', `%${safe}%`);
  }
  if (salary && /^\d+-\d+$/.test(salary)) {
    query = query.eq('currency', 'USD');
    query = query.or('salary_min.gte.1000,salary_max.gte.1000');
    const [lo, hi] = salary.split('-').map(n => parseInt(n, 10) * 1000);
    if (Number.isFinite(lo) && Number.isFinite(hi)) {
      query = query.or([
        `and(salary_max.gte.${lo},salary_max.lte.${hi})`,
        `and(salary_min.gte.${lo},salary_min.lte.${hi})`,
        `and(salary_min.lte.${lo},salary_max.gte.${hi})`,
      ].join(','));
    }
  }
  if (timezone) {
    const safe = timezone.replace(/[\\%_]/g, '\\$&').slice(0, 50);
    query = query.ilike('timezone', `%${safe}%`);
  }
  if (posted && /^\d+$/.test(posted)) {
    const days = parseInt(posted, 10);
    if (days > 0 && days <= 365) {
      const since = new Date(Date.now() - days * 86_400_000).toISOString();
      query = query.gte('posted_at', since);
    }
  }
  if (sort === 'salary') {
    query = query.order('salary_max', { ascending: false, nullsFirst: false });
  } else query = query.order('featured', { ascending: false }).order('posted_at', { ascending: false });

  const from = (page - 1) * JOBS_PER_PAGE;
  query = query.range(from, from + JOBS_PER_PAGE - 1);

  const { data, count, error } = await query;
  // Earlier versions of this branch returned total=0, jobs=[] when the
  // SDK call failed — which rendered as "No jobs found" in the UI and
  // looked indistinguishable from a real empty result. The user saw
  // that flash whenever the no-q query timed out at the lambda level.
  // Log loudly so the failure shows up in Vercel runtime logs, and
  // surface a small `error: true` flag so the page can render an
  // actual "Couldn't load — refresh" state instead of a fake zero.
  const outOfRange = !!error && (
    error.code === 'PGRST103' ||
    /range not satisfiable/i.test(error.message)
  );
  if (error && !outOfRange) {
    console.error('[fetchJobs] no-q SELECT failed:', error.message);
  }
  const jobs = (data ?? []).map((j: any) => transform(j, seePaid, seeCompany));
  const total = count ?? jobs.length;
  const result: FetchJobsResult = {
    jobs,
    total,
    page,
    pages: Math.max(1, Math.ceil(total / JOBS_PER_PAGE)),
    error: !!error && !outOfRange,
    outOfRange,
  };
  if (error && !outOfRange) throw new ListingQueryError(result);
  return result;
}

// 60s shared cache over the listing queries — the count('exact') +
// filtered SELECT run at most once per minute per
// distinct filter combination + column variant, instead of on every
// request. Tagged so /api/jobs admin mutations can flush instantly.
const queryJobsListingCached = unstable_cache(
  queryJobsListing,
  ['jobs-listing-summary-v2'],
  { revalidate: 60, tags: ['jobs', 'jobs-listing'] },
);

async function fetchJobs(sp: SearchParams): Promise<FetchJobsResult> {
  const params = normalizeParams(sp);
  // Plan resolution stays per-request (it reads the session cookie); for
  // anonymous traffic getRequesterPlan short-circuits without hitting the
  // Auth server. Only the heavy data work below is cached.
  const requesterPlan = await getRequesterPlan(await createServerSupabaseClient());
  const seePaid = canSeePaidFields(requesterPlan);
  const seeCompany = canSeeCompanyName(requesterPlan);
  try {
    return await queryJobsListingCached(params, seePaid, seeCompany);
  } catch (err) {
    if (err instanceof ListingQueryError) return err.result;
    console.error('[fetchJobs] listing query threw:', err instanceof Error ? err.message : String(err));
    return { jobs: [], total: 0, page: params.page, pages: 1, error: true };
  }
}

// Build the page-number window for the pagination control. Mirrors the
// hand-rolled logic from the previous client version: pins first + last,
// fills with a sliding window centred on `page`, dedupes overlaps.
function pageWindow(page: number, pages: number): number[] {
  if (pages <= 5) return Array.from({ length: pages }, (_, i) => i + 1);
  const numbers = [1];
  let start = page - 2;
  if (start < 2) start = 2;
  if (start + 2 > pages - 1) start = pages - 1 - 2;
  if (start < 2) start = 2;
  for (let i = 0; i < 3; i++) numbers.push(start + i);
  numbers.push(pages);
  const seen = new Set<number>();
  return numbers.filter(n => {
    if (seen.has(n) || n < 1 || n > pages) return false;
    seen.add(n); return true;
  });
}

function paginationHref(sp: SearchParams, targetPage: number): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) if (v && k !== 'page') p.set(k, v);
  if (targetPage > 1) p.set('page', String(targetPage));
  const qs = p.toString();
  return qs ? `/jobs?${qs}` : '/jobs';
}

export default async function JobsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  // Next 15+ made searchParams async — must be awaited once at the top
  // and then read off the resolved object. Rename to `sp` to avoid
  // shadowing the closure-captured prop in the helper calls below
  // (`paginationHref(sp, …)` is functionally identical to passing the
  // raw object that previously came in synchronously).
  const sp = await searchParams;
  const { jobs, total, page, pages, error: fetchError, outOfRange } = await fetchJobs(sp);

  // PostgREST returns PGRST103 before it gives us a count when an offset is
  // beyond the result set. Recover to page one instead of presenting a fake
  // database failure.
  if (outOfRange && page > 1) {
    redirect(paginationHref(sp, 1));
  }

  // A stale/hand-entered ?page=N past the last page would otherwise render the
  // generic "No jobs found" empty state even though the result set is large.
  // Bounce to the last real page instead. Only when we genuinely have results
  // and aren't in an error state (an errored fetch reports pages=1 and owns its
  // own error UI).
  if (!fetchError && total > 0 && page > pages) {
    redirect(paginationHref(sp, pages));
  }

  const category   = (sp.category ?? 'all') as JobCategory | 'all';
  const q          = sp.q ?? '';
  const workplace = parseWorkplace(sp.workplace, sp.remote === 'false' ? 'all' : 'remote');
  const workplaceLabel = WORKPLACE_OPTIONS.find(o => o.value === workplace)!.label;
  const salary     = sp.salary ?? '';
  const activeFilterCount = ['type','level','salary','timezone','posted','region','country']
    .filter(k => sp[k as keyof SearchParams]).length;
  const hasActive = !!(q || workplace !== 'remote' || (category && category !== 'all') || activeFilterCount > 0);
  const catMeta = CATEGORY_META[category as keyof typeof CATEGORY_META] ?? CATEGORY_META['all'];

  // JSON-LD ItemList of JobPostings — gives Google + AI engines a clean
  // structured signal that this page is a real, fresh job feed worth
  // citing. We emit lightweight stubs (no full description in the list)
  // and let crawlers follow to /jobs/[id] for the detailed JobPosting.
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://www.rivetalent.com';
  const itemList = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `${workplaceLabel} jobs on RiveTalent AI`,
    // The full size of the live result set for this view, not just the
    // current page slice — previously this reported `jobs.length` (≤ one
    // page), understating the feed and undercutting the "fresh, large job
    // board" signal. The itemListElement below is a 25-item sample.
    numberOfItems: total,
    itemListElement: jobs.slice(0, 25).map((j, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: `${baseUrl}/jobs/${j.id}`,
      name: `${j.title} at ${j.company}`,
    })),
  };

  const pagerItem = cn(
    'inline-flex h-11 min-w-10 items-center justify-center rounded-md border px-3 text-sm font-semibold tabular',
    'transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-canvas',
    'sm:h-10',
  );
  const pagerIdle = 'border-line bg-surface text-ink-2 shadow-xs hover:border-line-strong hover:text-ink';

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList).replace(/</g, '\\u003c') }}
      />

      {/* Search hero: title, honest live count, then the filter island.
          The live search/filter UI lives in JobsFiltersBar (client). */}
      <section className="relative isolate overflow-hidden border-b border-line">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute inset-0 bg-gradient-to-b from-mist via-canvas to-canvas dark:from-night-900 dark:via-canvas" />
          <div className="absolute inset-0 bg-grid mask-radial opacity-60 dark:opacity-40" />
          <div className="absolute -right-40 -top-48 h-[640px] w-[640px] rounded-full bg-brand-400/25 blur-[130px] dark:bg-brand-600/20" />
        </div>
        <Container size="wide" className="pb-6 pt-4 sm:pb-10 sm:pt-10">
          <nav aria-label="Breadcrumb">
            <ol className="flex items-center gap-1.5 text-[13px] text-ink-4">
              <li>
                <Link href="/" className="rounded-sm transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">Home</Link>
              </li>
              <li aria-hidden="true"><ChevronRight className="h-3.5 w-3.5" /></li>
              <li aria-current="page" className="font-medium text-ink-2">Browse jobs</li>
            </ol>
          </nav>

          <div className="mt-3 flex flex-col gap-3 sm:mt-5 sm:gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <Eyebrow>Job search</Eyebrow>
              <h1 className="mt-2 text-balance text-display-3 font-extrabold text-ink sm:mt-3">Find your next opportunity</h1>
              {/* Hidden below sm so the first results reach the first screen on
                  phones; the hiring-country caveat is repeated on every card
                  and on the job page. */}
              <p className="mt-3 hidden max-w-xl text-[15px] leading-relaxed text-ink-3 sm:block sm:text-md">
                Explore remote, on-site and relocation opportunities. Check each employer&rsquo;s hiring countries before applying.
              </p>
            </div>
            <ul className="flex flex-wrap gap-2 text-[13px] lg:justify-end">
              {fetchError ? (
                // The query failed, so there is no count to show: no live dot
                // and no "0 live roles" above the error card.
                <li className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/90 px-3 py-1.5 font-medium text-ink-3 shadow-xs">
                  Live count unavailable
                </li>
              ) : (
                <li className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/90 px-3 py-1.5 font-semibold text-ink shadow-xs">
                  <span className="relative flex h-2 w-2" aria-hidden="true">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-50 motion-reduce:hidden" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
                  </span>
                  <span><span className="tabular">{total.toLocaleString()}</span> live roles</span>
                </li>
              )}
              <li className="hidden items-center gap-1.5 rounded-full border border-line bg-surface/90 px-3 py-1.5 text-ink-3 shadow-xs sm:inline-flex">
                <MapPin className="h-3.5 w-3.5 text-ink-4" aria-hidden="true" />
                Employer location shown when available
              </li>
            </ul>
          </div>

          {/* Filter UI — client island. URL changes re-run the server fetch above. */}
          <div className="mt-4 sm:mt-8">
            <JobsFiltersBar />
          </div>
        </Container>
      </section>

      <Container size="wide" className="pb-8 pt-5 sm:py-10">
        {/* Results header / toolbar */}
        <div className="mb-4 flex sm:mb-5 flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-bold tracking-[-0.015em] text-ink sm:text-xl">
              {q ? `Results for "${q}"` : category === 'all' ? `${workplaceLabel} opportunities` : `${catMeta.label} Jobs`}
            </h2>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-ink-3">
              {fetchError
                ? <span>Results unavailable</span>
                : <span><b className="font-bold text-ink tabular">{total.toLocaleString()}</b> matching jobs</span>}
              {total > 0 && <Badge tone="primary" size="sm">{workplaceLabel}</Badge>}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {hasActive && <ClearAllButton />}
          </div>
        </div>

      {/* Grid */}
      {jobs.length === 0 ? (
        fetchError ? (
          // Distinguish a DB error from an honest empty result so users
          // don't see "No jobs found" when the actual cause was a query
          // timeout. Refresh works because the next request retries the
          // same SDK call (cold-lambda was the most common cause).
          <Card padding="none" className="border-warning/30 shadow-card">
            <EmptyState
              art={<UnlinkedArt />}
              title="Couldn’t load jobs"
              description="We hit a hiccup talking to the database. Refresh the page to try again."
              // Retry the same search: keep every query param (and the page).
              actions={<Link href={paginationHref(sp, page)} className={buttonVariants({ size: 'lg' })}>Try again</Link>}
            />
          </Card>
        ) : (
          <Card padding="none" className="shadow-card">
            <EmptyState
              art={<SearchArt />}
              title="No jobs found"
              description={salary ? (
                <>
                  Most jobs on the site don&rsquo;t publish a salary range, so the salary filter
                  excludes them. <Link href={paginationHref({ ...sp, salary: '' }, 1)} className="font-semibold text-primary-ink underline-offset-4 hover:underline">Clear the salary filter</Link> to see all matching jobs.
                </>
              ) : 'Try different keywords or remove some filters.'}
              actions={<Link href="/jobs" className={buttonVariants({ size: 'lg' })}>Show all jobs</Link>}
            />
          </Card>
        )
      ) : (
        <>
          <div className="mb-10 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {jobs.map(job => <JobCard key={job.id} job={job} />)}
          </div>

          {/* Pagination — plain <Link>s so it works without JS. */}
          {pages > 1 && (
            <nav aria-label="Pagination" className="flex flex-wrap items-center justify-center gap-1.5">
              {page > 1 ? (
                <Link href={paginationHref(sp, page - 1)} aria-label="Previous page" className={cn(pagerItem, pagerIdle)}>
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : (
                <span className={cn(pagerItem, 'pointer-events-none border-line bg-surface text-ink-5 opacity-60')} aria-hidden>
                  <ChevronLeft className="h-4 w-4" />
                </span>
              )}
              {pageWindow(page, pages).map(p => (
                <Link
                  key={p}
                  href={paginationHref(sp, p)}
                  aria-current={p === page ? 'page' : undefined}
                  className={cn(pagerItem, p === page ? 'border-primary bg-primary text-white shadow-xs' : pagerIdle)}
                >
                  {p}
                </Link>
              ))}
              {page < pages ? (
                <Link href={paginationHref(sp, page + 1)} aria-label="Next page" className={cn(pagerItem, pagerIdle)}>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : (
                <span className={cn(pagerItem, 'pointer-events-none border-line bg-surface text-ink-5 opacity-60')} aria-hidden>
                  <ChevronRight className="h-4 w-4" />
                </span>
              )}
            </nav>
          )}
        </>
      )}
      </Container>
    </>
  );
}
