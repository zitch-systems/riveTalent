import { applyWorkplaceFilter, parseWorkplace, WORKPLACE_OPTIONS, type WorkplaceFilter } from '@/lib/jobs/workplace-filter';
// app/jobs/(list)/page.tsx — Jobs listing (Server Component).
// The (list) folder keeps loading.tsx to this page: /jobs/country and its
// siblings are built ahead and must not open on a loading screen.
//
// Previously the entire page was `'use client'`, which meant AI/non-JS
// crawlers (Bing, Perplexity, ClaudeBot, GPTBot) and Google's freshness
// reads saw only the loading skeleton. Now the page renders the first
// page of jobs + a JobPosting ItemList JSON-LD server-side, while the
// filter UI lives in a JobsFiltersBar client island that updates the URL
// (which re-runs this server fetch).
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { unstable_cache } from 'next/cache';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { createAdminSupabaseClient, createServerSupabaseClient } from '@/lib/supabase/server';
import { notExpired, NOT_FLAGGED } from '@/lib/jobs-visibility';
import { getRequesterPlan, canSeePaidFields, canSeeCompanyName } from '@/lib/auth/requester-plan';
import { applyPageUrl } from '@/lib/jobs/apply-url';
import { applyPlaceFilter, applyTimezoneFilter } from '@/lib/jobs/region-terms';
import { applyTextSearch, searchNamesEmployer, searchText } from '@/lib/jobs/text-search';
import { HIRING_COLUMNS, applyOpenToFilter, hiringColumnsReady } from '@/lib/jobs/hiring-filter';
import { jobHiring } from '@/lib/jobs/hiring-countries';
import { openToCountry } from '@/lib/jobs/open-to';
import { HIDDEN_COMPANY_LABEL, scrubCompanyIdentity, UNNAMED_COMPANY } from '@/lib/jobs/company-mask';
import { cn, CATEGORY_META, isNewJob } from '@/lib/utils';
import { plainLine } from '@/lib/job-description';
import { JobCard } from '@/components/jobs/JobCard';
import { JobsFiltersBar, ClearAllButton } from '@/components/jobs/JobsFiltersBar';
import { PagerPending } from './PagerPending';
import { Card, Container, EmptyState } from '@/components/ui/primitives';
import { buttonVariants } from '@/components/ui/Button';
import { SearchArt, UnlinkedArt } from '@/components/brand/Illustrations';
import sunrise from '@/public/images/scenes/sunrise-city.jpg';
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
  'remote,featured,source,source_url,posted_at,expires_at,created_at';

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
  /** Where the visitor lives (an OPEN_TO_COUNTRIES slug): jobs open to people there. */
  from?:        string;
  /** '1': visa sponsorship only (the "Move for work" journey). */
  visa?:        string;
  sort?:        string;
  page?:        string;
}

function transform(j: any, seePaid: boolean, seeCompany: boolean): Job {
  const scrub = (text: string): string =>
    seeCompany ? text : scrubCompanyIdentity(text, j.company);
  return {
    id:           j.id,
    title:        scrub(plainLine(j.title ?? '')),
    company:      seeCompany ? j.company : HIDDEN_COMPANY_LABEL,
    unnamed:      j.company === UNNAMED_COMPANY,
    companyId:    seeCompany ? (j.company_id ?? undefined) : undefined,
    logo:         seeCompany ? (j.logo ?? (j.company?.[0]?.toUpperCase() ?? '?')) : '?',
    category:     j.category ?? 'other',
    type:         j.type ?? 'full-time',
    level:        j.level ?? 'mid',
    salaryText: j.salary_text ?? undefined,
    workplaceType: j.workplace_type ?? 'unknown',
    relocationSupported: j.relocation_supported === true,
    visaSponsorship: j.visa_sponsorship === true,
    ...jobHiring(j),
    salaryMin:    j.salary_min ?? undefined,
    salaryMax:    j.salary_max ?? undefined,
    currency:     j.currency ?? 'USD',
    location:     j.location ?? 'Location not specified',
    timezone:     j.timezone ?? undefined,
    description:  '',
    // Off-site apply channel gated by plan — see lib/auth/requester-plan.
    // Free + anon: stripped (the Apply button on JobCard shows the
    // Subscribe paywall instead of redirecting).
    applyUrl:     seePaid ? applyPageUrl(j.apply_url) ?? undefined : undefined,
    applyEmail:   seePaid ? (j.apply_email ?? undefined) : undefined,
    posted:       j.posted_at ?? j.created_at ?? new Date().toISOString(),
    expires:      j.expires_at ?? undefined,
    featured:     j.featured ?? false,
    isNew:        isNewJob(j.posted_at),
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
  from: string; visa: boolean;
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
    from:       openToCountry(sp.from)?.slug ?? '',
    visa:       sp.visa === '1',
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
async function queryJobsListing(p: ListingParams, seePaid: boolean, seeCompany: boolean, hiringReady: boolean): Promise<FetchJobsResult> {
  const { q, category, type, level, salary, timezone, posted, workplace, region, country, visa, sort, page } = p;
  const supabase = createAdminSupabaseClient();
  // The hiring columns arrive with a database update; until it has run, cards
  // read the location instead and the "open to" filter is switched off.
  const cardCols = hiringReady ? `${JOB_CARD_COLUMNS},${HIRING_COLUMNS}` : JOB_CARD_COLUMNS;
  const cols = seePaid ? `${cardCols},apply_url,apply_email` : cardCols;

  // Use one indexed query for search, workplace filters, count and pagination.
  const safeQ = searchText(q);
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
  query = applyTextSearch(query, safeQ, seeCompany);
  query = applyPlaceFilter(query, country || region);
  if (hiringReady && workplace !== 'relocation') query = applyOpenToFilter(query, openToCountry(p.from)?.code);
  if (visa) query = query.eq('visa_sponsorship', true);
  query = applyTimezoneFilter(query, timezone);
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
  const found: any[] = data ?? [];
  const jobs = found
    .filter(j => seeCompany || !searchNamesEmployer(safeQ, j.company))
    .map(j => transform(j, seePaid, seeCompany));
  const total = (count ?? found.length) - (found.length - jobs.length);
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

async function fetchJobs(sp: SearchParams): Promise<FetchJobsResult & { seeCompany: boolean; hiringReady: boolean }> {
  const params = normalizeParams(sp);
  const hiringReady = await hiringColumnsReady();
  // Plan resolution stays per-request (it reads the session cookie); for
  // anonymous traffic getRequesterPlan short-circuits without hitting the
  // Auth server. Only the heavy data work below is cached.
  const requesterPlan = await getRequesterPlan(await createServerSupabaseClient());
  const seePaid = canSeePaidFields(requesterPlan);
  const seeCompany = canSeeCompanyName(requesterPlan);
  try {
    return { ...await queryJobsListingCached(params, seePaid, seeCompany, hiringReady), seeCompany, hiringReady };
  } catch (err) {
    if (err instanceof ListingQueryError) return { ...err.result, seeCompany, hiringReady };
    console.error('[fetchJobs] listing query threw:', err instanceof Error ? err.message : String(err));
    return { jobs: [], total: 0, page: params.page, pages: 1, error: true, seeCompany, hiringReady };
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
  const { jobs, total, page, pages, error: fetchError, outOfRange, seeCompany, hiringReady } = await fetchJobs(sp);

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
  const visaOnly   = sp.visa === '1';
  const activeFilterCount = ['type','level','salary','timezone','posted','region','country','visa']
    .filter(k => sp[k as keyof SearchParams]).length;
  // "Move for work" is about the destination, so where you live is not a filter there.
  const openTo = hiringReady && workplace !== 'relocation' ? openToCountry(sp.from) : null;
  const hasActive = !!(q || workplace !== 'remote' || (category && category !== 'all') || activeFilterCount > 0 || openTo);
  const catMeta = CATEGORY_META[category as keyof typeof CATEGORY_META] ?? CATEGORY_META['all'];
  // "48 remote jobs in Design for “figma”", or without the count when the
  // query failed and there is none to show.
  const matching = [
    workplace !== 'all' && !(workplace === 'relocation' && visaOnly) && workplaceLabel.toLowerCase(),
    !fetchError && total === 1 ? 'job' : 'jobs',
    visaOnly && 'with visa sponsorship',
    category !== 'all' && `in ${catMeta.label}`,
    q && `for “${q}”`,
  ].filter(Boolean).join(' ') + (openTo ? `, open to people in ${openTo.name}` : '');
  const resultsHeading = fetchError ? matching.charAt(0).toUpperCase() + matching.slice(1) : `${total.toLocaleString()} ${matching}`;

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
    'relative inline-flex h-11 min-w-10 items-center justify-center rounded-md border px-3 text-sm font-semibold tabular',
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

      {/* A city at sunrise, with the search field sitting on its bottom edge.
          The live search/filter UI lives in JobsFiltersBar (client). */}
      <div className="relative overflow-hidden bg-[#847664]">
        <Image
          src={sunrise}
          alt=""
          fill
          loading="eager"
          fetchPriority="high"
          placeholder="blur"
          sizes="100vw"
          className="object-cover object-[50%_30%] sm:object-[50%_38%]"
        />
        <span
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(to_top,rgb(10_20_40/0.66),rgb(10_20_40/0.46)_45%,rgb(10_20_40/0)_86%)] sm:bg-[linear-gradient(to_right,rgb(10_20_40/0.86),rgb(10_20_40/0.68)_48%,rgb(10_20_40/0.42)_66%,rgb(10_20_40/0)_90%)]"
        />
        <Container className="relative pb-12 pt-14 text-white sm:pb-16 sm:pt-16 lg:pt-20">
          <nav aria-label="Breadcrumb" className="hidden sm:block">
            <ol className="flex items-center gap-1.5 text-sm text-white/85">
              <li>
                <Link href="/" className="-my-1 rounded-sm py-1 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">Home</Link>
              </li>
              <li aria-hidden="true"><ChevronRight className="h-3.5 w-3.5" /></li>
              <li aria-current="page" className="font-semibold">Browse jobs</li>
            </ol>
          </nav>
          <h1 className="text-balance text-display-3 font-extrabold sm:mt-3 sm:text-display-2">Find your next opportunity</h1>
          {/* Hidden below sm so the first results reach the first screen on
              phones; the hiring-country caveat is repeated on every card
              and on the job page. */}
          <p className="mt-3 hidden max-w-[42ch] text-pretty text-md leading-relaxed text-white/90 sm:block lg:max-w-[52ch]">
            Explore remote, on-site and relocation opportunities. Check each employer&rsquo;s hiring countries before applying.
          </p>
        </Container>
      </div>
      <Container className="relative -mt-[31px]">
        {/* Filter UI — client island. URL changes re-run the server fetch above. */}
        <JobsFiltersBar openToReady={hiringReady} />
      </Container>

      <Container className="pb-12 pt-5 sm:pb-20 sm:pt-10">
        <div className="flex flex-wrap items-center justify-between gap-x-4 sm:mb-5">
          <h2 className="tabular text-xl font-extrabold tracking-[-0.025em] text-ink sm:text-2xl">{resultsHeading}</h2>
          {hasActive && <div className="-ml-3 sm:ml-0"><ClearAllButton /></div>}
        </div>

      {/* Grid */}
      {jobs.length === 0 ? (
        fetchError ? (
          // Distinguish a DB error from an honest empty result so users
          // don't see "No jobs found" when the actual cause was a query
          // timeout. Refresh works because the next request retries the
          // same SDK call (cold-lambda was the most common cause).
          <Card padding="none" className="mt-4 border-warning/30 shadow-card">
            <EmptyState
              art={<UnlinkedArt />}
              title="Couldn’t load jobs"
              description="We hit a hiccup talking to the database. Refresh the page to try again."
              // Retry the same search: keep every query param (and the page).
              actions={<Link href={paginationHref(sp, page)} className={buttonVariants({ size: 'lg' })}>Try again</Link>}
            />
          </Card>
        ) : (
          <Card padding="none" className="mt-4 shadow-card">
            <EmptyState
              art={<SearchArt />}
              title="No jobs found"
              description={salary ? (
                <>
                  Most jobs on the site don&rsquo;t publish a salary range, so the salary filter
                  excludes them. <Link href={paginationHref({ ...sp, salary: '' }, 1)} className="font-semibold text-primary-ink underline-offset-4 hover:underline">Clear the salary filter</Link> to see all matching jobs.
                </>
              ) : q && !seeCompany ? (
                <>
                  Try a job title or a skill, or remove some filters. Searching by employer name comes with{' '}
                  <Link href="/pricing" className="font-semibold text-primary-ink underline-offset-4 hover:underline">Pro</Link>.
                </>
              ) : 'Try different keywords or remove some filters.'}
              actions={<Link href="/jobs" className={buttonVariants({ size: 'lg' })}>Show all jobs</Link>}
            />
          </Card>
        )
      ) : (
        <>
          {/* Ruled rows on phones, cards from md. */}
          <div className="mb-10 border-b border-line max-md:divide-y max-md:divide-line md:grid md:grid-cols-2 md:gap-4 md:border-0 xl:grid-cols-3">
            {jobs.map(job => <JobCard key={job.id} job={job} />)}
          </div>

          {/* Pagination — plain <Link>s so it works without JS. */}
          {pages > 1 && (
            <nav aria-label="Pagination" className="flex flex-wrap items-center justify-center gap-1.5">
              {page > 1 ? (
                <Link href={paginationHref(sp, page - 1)} aria-label="Previous page" className={cn(pagerItem, pagerIdle)}>
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <PagerPending />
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
                  <PagerPending />
                </Link>
              ))}
              {page < pages ? (
                <Link href={paginationHref(sp, page + 1)} aria-label="Next page" className={cn(pagerItem, pagerIdle)}>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  <PagerPending />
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
