// app/jobs/[id]/page.tsx — Job detail page (Server Component).
//
// Previously this entire page was `'use client'`, which meant AI crawlers
// (Bing, Perplexity, ClaudeBot, GPTBot) and Google's freshness reads saw
// only the skeleton — the JSON-LD, the description, and the metadata were
// all hydrated client-side after the data fetch. Now the page is a Server
// Component: the job is fetched server-side, the JobPosting structured
// data + description + requirements + benefits ship in the initial HTML,
// and only the auth-dependent interactive bits (apply / save / share /
// admin / CV helper) are client islands.
//
// EMPLOYER MASK: the company name is a subscriber feature — only Pro
// (monthly/annual) and admins get it. The decision is made server-side in
// fetchJob (see canSeeCompanyName + lib/jobs/company-mask.ts): for every
// other requester the real name never enters the response — not the DOM,
// not the <head> metadata, not the JSON-LD, not the client-island props.
// The old client-side CSS blur (CompanyMask) hid nothing here: the name
// sat in the tab title, view-source, and the structured data for everyone.
import { notFound } from 'next/navigation';
import Link from 'next/link';
import type { ReactNode } from 'react';
import {
  AlertTriangle, ArrowLeft, ArrowRight, Banknote, BarChart3, Briefcase, CalendarDays, Check, ChevronRight,
  Clock, Flag, Globe2, Laptop, Lock, MapPin, ShieldCheck, type LucideIcon,
} from 'lucide-react';
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import { canSeePaidFields, canSeeCompanyName } from '@/lib/auth/requester-plan';
import { getJobDetailRow, getExpiredJobMeta, getRequesterPlanCached } from '@/lib/jobs/job-detail';
import { HIDDEN_COMPANY_LABEL, scrubCompanyIdentity } from '@/lib/jobs/company-mask';
import { cn, capitalize, formatRelativeDate, formatSalary, CATEGORY_META } from '@/lib/utils';
import { normalizeJobDescription, jobDescriptionToHtml } from '@/lib/job-description';
import { skillSlug } from '@/lib/seo-slices';
import { getSourceTrust, describeSourceTrust } from '@/lib/source-trust';
import { JobActionsCard } from '@/components/jobs/JobActionsCard';
import { BackToJobsLink } from '@/components/jobs/BackToJobsLink';
import { SourceTrustBadge } from '@/components/jobs/SourceTrustBadge';
import { CompanyLogo } from '@/components/jobs/CompanyLogo';
import { JobDescription, InlineMarkdown } from '@/components/jobs/JobDescription';
import { BreadcrumbJsonLd } from '@/components/seo/BreadcrumbJsonLd';
import { Badge, Card, Container } from '@/components/ui/primitives';
import { buttonVariants } from '@/components/ui/Button';
import { SearchArt } from '@/components/brand/Illustrations';
import { companySlug } from '@/lib/company-slug';
import { hiringLocationDisclosure } from '@/lib/jobs/location-disclosure';
import type { Job } from '@/lib/types';

// NOTE: this route renders dynamically (the plan check reads cookies), so a
// page-level `revalidate` export has no effect here. The 5-minute caching
// lives in lib/jobs/job-detail.ts via unstable_cache — that's what stops the
// job row from being re-fetched per request / per crawler hit.

async function fetchJob(id: string): Promise<{ job: Job; showCompany: boolean } | null> {
  if (!id) return null;
    // Row + plan resolve concurrently:
    //   * row — the SAME cached fetch generateMetadata used this request
    //     (React cache() dedupe), so this usually costs nothing; across
    //     requests it's served from the 5-min unstable_cache.
    //   * plan — getRequesterPlan short-circuits to 'anon' without touching
    //     the Auth server when the request carries no Supabase auth cookie
    //     (the overwhelming majority of job-detail traffic + every crawler).
    const [data, requesterPlan] = await Promise.all([
      getJobDetailRow(id),
      getRequesterPlanCached(),
    ]);
    if (!data) return null;
    const seePaid = canSeePaidFields(requesterPlan);

    // Employer mask: the company name is Pro-only (monthly/annual + admin).
    // Masking happens HERE, before the row fans out into the DOM, the
    // JSON-LD, and the JobActionsCard client-island props (RSC flight
    // payload), so a non-subscriber's browser never receives the name in
    // any channel. scrub() additionally strips in-prose mentions ("About
    // Acme, Inc: …") from the free-text fields, and source_url is withheld
    // because ATS URLs spell the employer in their path/host.
    const showCompany = canSeeCompanyName(requesterPlan);
    const scrub = (t: string): string => (showCompany ? t : scrubCompanyIdentity(t, data.company));

    // Paywall: apply_url/apply_email are NEVER in the shared cache (it
    // stores SAFE_JOB_COLUMNS only — see the invariant note in
    // lib/jobs/job-detail.ts). Entitled sessions merge them in with one
    // per-request single-row read as service-role; anon/free skip it and
    // the fields stay undefined, exactly as before.
    let applyUrl: string | undefined;
    let applyEmail: string | undefined;
    if (seePaid) {
      const { data: paid } = await createAdminSupabaseClient()
        .from('jobs')
        .select('apply_url, apply_email')
        .eq('id', id)
        .maybeSingle();
      applyUrl   = paid?.apply_url   ?? undefined;
      applyEmail = paid?.apply_email ?? undefined;
    }
    // Map snake_case DB row → camelCase Job. Mirrors transformJob in
    // /api/jobs/route.ts but maps `posted_at → posted` (the field name the
    // Job type and downstream components actually use; the API route's
    // `postedAt` aliasing was a latent bug producing Invalid Date strings).
    const job: Job = {
      id:            data.id,
      title:         scrub(data.title),
      company:       showCompany ? data.company : HIDDEN_COMPANY_LABEL,
      companyId:     showCompany ? (data.company_id ?? undefined) : undefined,
      logo:          showCompany ? (data.logo ?? (data.company?.[0]?.toUpperCase() ?? '?')) : '?',
      category:      data.category ?? 'other',
      type:          data.type ?? 'full-time',
      level:         data.level ?? 'mid',
      salaryText: data.salary_text ?? undefined,
      workplaceType: data.workplace_type ?? 'unknown',
      relocationSupported: data.relocation_supported === true,
      visaSponsorship: data.visa_sponsorship === true,
      salaryMin:     data.salary_min ?? undefined,
      salaryMax:     data.salary_max ?? undefined,
      currency:      data.currency ?? 'USD',
      location:      data.location ?? 'Location not specified',
      timezone:      data.timezone ?? undefined,
      description:   scrub(data.description ?? ''),
      requirements:  Array.isArray(data.requirements) ? data.requirements.map((r: any) => scrub(String(r))) : undefined,
      skills:        data.skills ?? [],
      benefits:      Array.isArray(data.benefits) ? data.benefits.map((b: any) => scrub(String(b))) : undefined,
      applyUrl,
      applyEmail,
      posted:        data.posted_at ?? data.created_at ?? new Date().toISOString(),
      expires:       data.expires_at ?? undefined,
      featured:      data.featured ?? false,
      isNew:         data.is_new ?? false,
      source:        data.source ?? 'manual',
      sourceUrl:     showCompany ? (data.source_url ?? undefined) : undefined,
      remote:        data.remote ?? true,
    };
  return { job, showCompany };
}

// applicantLocationRequirements — Google's JobPosting spec REQUIRES that
// each entry be a `Country` with a real country name; multi-country regions
// like "Europe", "Africa" or the catch-all "Worldwide" are NOT valid Country
// values and make Google drop the structured data ("Invalid value in field
// applicantLocationRequirements"). So we only emit genuine countries here,
// and when a role is open globally (or we can't resolve a specific country)
// we OMIT the property entirely — with jobLocationType: TELECOMMUTE that
// already signals "remote, no location restriction", which is the correct,
// penalty-free way to express a worldwide-remote role.
const KNOWN_COUNTRIES: Array<readonly [string, string]> = [
  ['united states', 'United States'], ['us only', 'United States'], ['usa', 'United States'],
  ['canada', 'Canada'], ['uk', 'United Kingdom'], ['united kingdom', 'United Kingdom'],
  ['germany', 'Germany'], ['france', 'France'], ['spain', 'Spain'],
  ['netherlands', 'Netherlands'], ['poland', 'Poland'], ['portugal', 'Portugal'],
  ['nigeria', 'Nigeria'], ['kenya', 'Kenya'], ['south africa', 'South Africa'],
  ['ghana', 'Ghana'], ['egypt', 'Egypt'], ['india', 'India'],
  ['australia', 'Australia'], ['brazil', 'Brazil'], ['mexico', 'Mexico'],
];
/**
 * Returns an array of valid `Country` entries, or `null` when the role is
 * effectively global / unresolved (caller omits applicantLocationRequirements).
 */
function inferApplicantLocations(location: string | undefined): Array<{ '@type': string; name: string }> | null {
  if (!location) return null;
  const l = location.toLowerCase();
  const seen = new Set<string>();
  const hits: Array<{ '@type': string; name: string }> = [];
  for (const [needle, name] of KNOWN_COUNTRIES) {
    // Short country codes must match whole words: "us" in "Australia" is not
    // United States, and "uk" in "Ukraine" is not United Kingdom.
    const matches = needle === 'us' || needle === 'uk'
      ? new RegExp(`(^|[^a-z])${needle}([^a-z]|$)`).test(l)
      : l.includes(needle);
    if (matches && !seen.has(name)) { seen.add(name); hits.push({ '@type': 'Country', name }); }
  }
  // No specific country recognised (incl. "remote"/"worldwide"/"anywhere"
  // and multi-country regions like EMEA/LATAM/APAC) → omit the field.
  return hits.length > 0 ? hits : null;
}

// The description itself renders through components/jobs/JobDescription: a
// small, dependency-free markdown reader that emits React elements only (no
// HTML strings) and links only http(s)/mailto targets.

/* ── Presentation helpers (no data logic) ───────────────────────────────── */

const sectionTitle = 'text-lg font-bold tracking-[-0.015em] text-ink';

function Fact({ icon: Icon, label, children, sub, muted = false }: {
  icon: LucideIcon;
  label: string;
  children: ReactNode;
  sub?: ReactNode;
  muted?: boolean;
}) {
  return (
    <div className="min-w-0 rounded-md border border-line bg-surface/90 px-3.5 py-3 shadow-xs backdrop-blur-sm sm:px-4">
      <dt className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.08em] text-ink-4">
        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {label}
      </dt>
      <dd className={cn('mt-1 break-words text-[15px] font-semibold leading-snug', muted ? 'font-medium text-ink-3' : 'text-ink')}>
        {children}
        {sub && <span className="mt-0.5 block text-[13px] font-medium text-ink-3">{sub}</span>}
      </dd>
    </div>
  );
}

// Noindex "position closed" view for a job that existed but is no longer
// visible. Deliberately renders NO JobPosting structured data (the role is
// gone) and points the visitor at live inventory.
//
// The employer mask applies here too: for non-subscribers the "at Company"
// clause is dropped (a blurred upsell is pointless on a dead role), the
// title is scrubbed of in-prose mentions, and the company-hub link — whose
// slug spells the name — is hidden.
function ExpiredJobView({ title, company, showCompany }: { title: string; company: string; showCompany: boolean }) {
  const safeTitle = showCompany ? title : scrubCompanyIdentity(title, company);
  return (
    <section className="relative isolate overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-gradient-to-b from-mist via-canvas to-canvas dark:from-night-900 dark:via-canvas" />
        <div className="absolute inset-0 bg-grid mask-radial opacity-50 dark:opacity-30" />
      </div>
      <Container size="narrow" className="flex flex-col items-center py-16 text-center sm:py-24">
        <SearchArt />
        <Badge tone="neutral" className="mt-6 uppercase tracking-[0.08em]">Position Closed</Badge>
        <h1 className="mt-4 max-w-2xl text-balance text-display-3 font-extrabold text-ink">
          {safeTitle}
          {showCompany && company && <> at {company}</>} is no longer accepting applications
        </h1>
        <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-ink-3">
          This role has been filled or has expired. Other remote roles are live right now, so keep your search moving.
        </p>
        <div className="mt-8 flex w-full flex-col items-stretch justify-center gap-3 sm:w-auto sm:flex-row sm:items-center">
          <Link href="/jobs" className={buttonVariants({ size: 'lg' })}>
            Browse live remote jobs <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          {showCompany && company && (
            <Link href={`/companies/${companySlug(company)}`} className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
              More roles at {company}
            </Link>
          )}
        </div>
      </Container>
    </section>
  );
}

export default async function JobDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id;
  const result = await fetchJob(id);
  if (!result) {
    // Existed once but is now hidden (expired/flagged/inactive) → serve a
    // helpful, noindex "position closed" page with links back to live roles,
    // which is Google's recommended treatment for expired job postings
    // (better than a hard 404 for both users and crawl signals). The noindex
    // is set in generateMetadata; a genuinely unknown id still 404s.
    const expired = await getExpiredJobMeta(id);
    if (expired) {
      return (
        <ExpiredJobView
          title={expired.title}
          company={expired.company}
          showCompany={canSeeCompanyName(await getRequesterPlanCached())}
        />
      );
    }
    notFound();
  }
  const { job, showCompany } = result;

  const catMeta = CATEGORY_META[job.category] ?? CATEGORY_META.other;
  const salary = job.salaryText || formatSalary(job.salaryMin, job.salaryMax, job.currency) || 'Salary not listed';
  const locationInfo = hiringLocationDisclosure(job.location, job.remote);

  // JSON-LD structured data — server-rendered so AI/non-JS crawlers (Bing,
  // Perplexity, ClaudeBot, GPTBot) actually receive it. Schema reference:
  // https://developers.google.com/search/docs/appearance/structured-data/job-posting
  //
  // validThrough: prefer the upstream's real expires_at when present
  // (Google rewards accurate expiry signals with better crawl
  // prioritisation). Fall back to posted+30d when the ATS feed didn't
  // ship one — most don't. The staleness pass in /api/cron/daily hides
  // jobs older than 60 days from listing pages, so a 30-day fallback
  // here is conservative and matches Google Jobs' expectation that
  // postings expire within a reasonable window.
  // validThrough MUST be in the future. Google Jobs silently DROPS any
  // posting whose validThrough has already passed ("expired"), so a naive
  // posted+30d fallback would de-list every job older than 30 days even
  // though our own staleness gate keeps them visible for 60. We therefore
  // take the LATEST of {upstream expires_at, posted+TTL} and, if that's
  // still in the past (or for any reason absent), clamp it forward to
  // now + a short window so the listing stays eligible while it's live on
  // the site. When the staleness pass finally hides the job, the detail
  // page 404s and the posting drops out cleanly.
  const POSTING_TTL_DAYS = 45;
  const MIN_FUTURE_DAYS  = 14;
  const DAY_MS = 24 * 60 * 60 * 1000;
  const nowMs = Date.now();
  const postedMs = job.posted ? new Date(job.posted).getTime() : nowMs;
  const expiresMs = job.expires ? new Date(job.expires).getTime() : 0;
  const validThroughMs = Math.max(
    expiresMs,
    postedMs + POSTING_TTL_DAYS * DAY_MS,
    nowMs + MIN_FUTURE_DAYS * DAY_MS,
  );
  const validThrough = new Date(validThroughMs).toISOString();
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://www.rivetalent.com';

  // Google recommends an HTML-formatted description; fall back to plaintext
  // if the scraped body had no recoverable structure.
  const descriptionHtml = jobDescriptionToHtml(job.description ?? '')
    || normalizeJobDescription(job.description ?? '');
  // JobPosting.description is a REQUIRED field — an empty string makes Google
  // Search Console report "Missing field 'description'" and drop the rich
  // result. Many rows have no scraped body (the page itself falls back to
  // "full description is on the company's site"), so synthesize a minimal but
  // valid description for the structured data in that case.
  const jsonLdDescription = descriptionHtml
    || `${job.title} at ${job.company} — a remote ${catMeta.label.toLowerCase()} role`
       + `${job.location ? ` (${job.location})` : ''}. View details and apply on RemoteJobs44.`;
  const applicantLocations = inferApplicantLocations(job.location);

  const jsonLd: Record<string, any> = {
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: job.title,
    description: jsonLdDescription,
    datePosted: job.posted,
    validThrough,
    identifier: {
      '@type': 'PropertyValue',
      name: job.company,
      value: job.id,
    },
    employmentType: job.type === 'full-time' ? 'FULL_TIME'
                  : job.type === 'part-time' ? 'PART_TIME'
                  : job.type === 'contract'  ? 'CONTRACTOR'
                  : job.type === 'freelance' ? 'TEMPORARY'
                  : 'OTHER',
    ...(job.remote ? { jobLocationType: 'TELECOMMUTE' } : {}),
    // Only emit when we resolved real Country values; omitting it for a
    // global-remote role is the correct, penalty-free signal (see
    // inferApplicantLocations).
    ...(job.remote && applicantLocations ? { applicantLocationRequirements: applicantLocations } : {}),
    directApply: false,
    // For masked requesters job.company is already the placeholder label
    // (see fetchJob) and the hub links are dropped — /companies/hidden-company
    // is not a real page, and the slug would spell the employer out anyway.
    hiringOrganization: {
      '@type': 'Organization',
      name: job.company,
      // Point at our own canonical company hub so Google can tie the
      // posting to the employer entity (we don't have the employer's real
      // homepage in the feed, but the hub is a stable same-as target).
      ...(showCompany ? {
        sameAs: `${baseUrl}/companies/${companySlug(job.company)}`,
        url:    `${baseUrl}/companies/${companySlug(job.company)}`,
      } : {}),
    },
    skills: job.skills?.join(', ') ?? undefined,
    url: `${baseUrl}/jobs/${job.id}`,
  };
  // Structured data mirrors the on-page rule: only emit baseSalary for
  // US-dollar postings, so crawlers (Google Jobs) don't surface a pay figure
  // we deliberately hide for non-USD currencies.
  if ((job.currency ?? 'USD') === 'USD' && job.salaryMin) {
    jsonLd.baseSalary = {
      '@type': 'MonetaryAmount',
      currency: job.currency ?? 'USD',
      value: {
        '@type': 'QuantitativeValue',
        minValue: job.salaryMin,
        maxValue: job.salaryMax ?? job.salaryMin,
        unitText: 'YEAR',
      },
    };
  }

  // Presentation-only derived labels (no data changes).
  const workplaceLabel = job.workplaceType === 'remote' ? 'Remote'
    : job.workplaceType === 'hybrid' ? 'Hybrid'
    : job.workplaceType === 'onsite' ? 'On-site'
    : job.remote ? 'Remote' : 'Not stated';
  const arrangementExtras = [
    job.relocationSupported ? 'Relocation support' : null,
    job.visaSponsorship ? 'Visa sponsorship' : null,
  ].filter(Boolean).join(' · ');
  const trustMeta = describeSourceTrust(getSourceTrust(job.source));
  const hasDescription = !!job.description && job.description.trim().length > 40;

  return (
    <div className="pb-24 lg:pb-0">
      {showCompany && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
        />
      )}
      {/* Breadcrumb: Home › Jobs › <Company> › <Title>. Lets Google
          render sitelinks under the result in SERPs. The company crumb only
          exists for entitled requesters — its name AND href slug would both
          hand the employer to a masked viewer reading the page source. */}
      <BreadcrumbJsonLd
        items={[
          { name: 'Home',     href: '/'                                 },
          { name: 'Jobs',     href: '/jobs'                             },
          ...(showCompany ? [{ name: job.company, href: `/companies/${companySlug(job.company)}` }] : []),
          { name: job.title,  href: `/jobs/${job.id}`                   },
        ]}
      />

      {/* Header: breadcrumb, title, employer (or the server-decided mask) and
          the facts people decide on. Apply / save / share stay in the
          JobActionsCard client island so the paywall gating is unchanged. */}
      <section className="relative isolate overflow-hidden border-b border-line">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute inset-0 bg-gradient-to-b from-mist via-canvas to-canvas dark:from-night-900 dark:via-canvas" />
          <div className="absolute inset-0 bg-grid mask-radial opacity-60 dark:opacity-30" />
          <div className="absolute -right-32 -top-40 h-[420px] w-[420px] rounded-full bg-brand-400/20 blur-[120px] dark:bg-brand-600/15" />
        </div>
        <Container className="pb-8 pt-5 sm:pb-10 sm:pt-7">
          <nav aria-label="Breadcrumb">
            <ol className="flex min-w-0 items-center gap-1 text-[13px] text-ink-3">
              <li className="shrink-0">
                <Link href="/" className="rounded-sm px-0.5 transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">Home</Link>
              </li>
              <li aria-hidden="true" className="shrink-0 text-ink-5"><ChevronRight className="h-3.5 w-3.5" /></li>
              <li className="shrink-0">
                <Link href="/jobs" className="rounded-sm px-0.5 transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">Jobs</Link>
              </li>
              <li aria-hidden="true" className="shrink-0 text-ink-5"><ChevronRight className="h-3.5 w-3.5" /></li>
              <li className="min-w-0 truncate font-medium text-ink-2" aria-current="page">{job.title}</li>
            </ol>
          </nav>

          <div className="mt-6 flex items-start gap-4 sm:mt-8 sm:gap-5">
            <CompanyLogo
              src={showCompany ? job.logo : undefined}
              company={showCompany ? job.company : 'Company'}
              size={60}
              decorative
              className="hidden shadow-card xs:grid"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge tone="neutral">{catMeta.label}</Badge>
                {job.featured && <Badge tone="primary">Featured</Badge>}
                {job.isNew && <Badge tone="success">New</Badge>}
              </div>
              <h1 className="mt-3 text-balance text-display-3 font-extrabold text-ink">{job.title}</h1>
              {/* Server-decided employer mask: entitled requesters (Pro and
                  admin) get the real name in plain text; everyone else gets an
                  explicit "Employer name with Pro" chip instead of blurred
                  placeholder text (job.company already holds the placeholder
                  label — see fetchJob). Location and arrangement are in the
                  facts below, so this line carries only the employer. */}
              <p className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[15px] text-ink-2">
                {showCompany ? (
                  <span className="font-semibold text-ink">{job.company}</span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface/90 px-2.5 py-1 text-[13px] font-semibold text-ink-3 shadow-xs">
                    <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    Employer name with Pro
                  </span>
                )}
              </p>
            </div>
          </div>

          <dl className="mt-7 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_minmax(0,0.85fr)_minmax(0,0.85fr)_minmax(0,1.3fr)_minmax(0,0.95fr)]">
            <Fact icon={MapPin} label="Location" sub={job.timezone ? <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" aria-hidden="true" />{job.timezone}</span> : undefined}>
              {job.location}
            </Fact>
            <Fact icon={Laptop} label="Arrangement" sub={arrangementExtras || undefined}>{workplaceLabel}</Fact>
            <Fact icon={Briefcase} label="Job type">{capitalize(job.type)}</Fact>
            <Fact icon={BarChart3} label="Level">{job.level ? capitalize(job.level) : 'Not stated'}</Fact>
            <Fact icon={Banknote} label="Pay" muted={salary === 'Salary not listed'}>{salary}</Fact>
            <Fact icon={CalendarDays} label="Posted">{formatRelativeDate(job.posted)}</Fact>
          </dl>
        </Container>
      </section>

      <Container className="py-8 sm:py-10">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-10 xl:gap-14">
          {/* Actions first in reading order (Apply, Save, Share); placed in
              the right column and kept in view from lg up. */}
          <aside aria-label="Apply and save" className="space-y-4 lg:sticky lg:top-24 lg:col-start-2 lg:row-start-1 lg:self-start">
            {/* Apply / save / share / admin / CV helper — all interactive, one
                client island. Paywall gating + apply behaviour preserved. */}
            <JobActionsCard job={job} />
          </aside>

          <div className="min-w-0 lg:col-start-1 lg:row-start-1">
            <section
              aria-label="Hiring location"
              className={cn(
                'flex gap-3.5 rounded-lg border p-4 sm:p-5',
                locationInfo.uncertain ? 'border-warning/30 bg-warning-soft' : 'border-line bg-surface-2',
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'grid h-9 w-9 shrink-0 place-items-center rounded-[10px]',
                  locationInfo.uncertain ? 'bg-surface text-warning-ink' : 'bg-surface text-primary-ink ring-1 ring-inset ring-line',
                )}
              >
                {locationInfo.uncertain ? <AlertTriangle className="h-[18px] w-[18px]" /> : <Globe2 className="h-[18px] w-[18px]" />}
              </span>
              <div className="min-w-0">
                <h2 className={cn('text-[15px] font-bold', locationInfo.uncertain ? 'text-warning-ink' : 'text-ink')}>{locationInfo.label}</h2>
                <p className={cn('mt-1 break-words text-sm leading-relaxed', locationInfo.uncertain ? 'text-warning-ink' : 'text-ink-2')}>{locationInfo.detail}</p>
              </div>
            </section>

            <section aria-labelledby="about-role" className="mt-10">
              <h2 id="about-role" className={sectionTitle}>About the role</h2>
              {hasDescription ? (
                <JobDescription text={job.description} className="mt-4" />
              ) : (
                <div className="mt-4 rounded-lg border border-line bg-surface-2 p-4 text-sm leading-relaxed text-ink-3 sm:p-5">
                  <p>
                    Full description is on the company&rsquo;s site. Use the <strong className="text-ink">apply button</strong> to view the listing and apply.
                  </p>
                </div>
              )}
            </section>

            {job.requirements && job.requirements.length > 0 && (
              <section aria-labelledby="requirements" className="mt-10">
                <h2 id="requirements" className={sectionTitle}>Requirements</h2>
                <ul className="mt-4 space-y-3">
                  {job.requirements.map((r, i) => (
                    <li key={i} className="flex gap-3 text-[15px] leading-relaxed text-ink-2">
                      <span aria-hidden="true" className="mt-[3px] grid h-5 w-5 shrink-0 place-items-center rounded-full bg-success-soft text-success-ink">
                        <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                      </span>
                      <span className="min-w-0 break-words"><InlineMarkdown text={r} /></span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {job.skills && job.skills.length > 0 && (
              <section aria-labelledby="skills" className="mt-10">
                <h2 id="skills" className={sectionTitle}>Skills</h2>
                {/* Plain anchors that feed PageRank into the /jobs/skill/[slug]
                    landing pages when the skill is in our SEO catalogue; unknown
                    skills fall back to /jobs?q=. */}
                <div className="mt-4 flex flex-wrap gap-2">
                  {job.skills.map(s => {
                    const slug = skillSlug(s);
                    const href = slug ? `/jobs/skill/${slug}` : `/jobs?q=${encodeURIComponent(s)}`;
                    return (
                      <Link
                        key={s}
                        href={href}
                        className="inline-flex min-h-[44px] items-center rounded-full border border-line bg-surface px-4 text-[13px] font-semibold text-ink-2 shadow-xs transition-colors duration-150 hover:border-primary/50 hover:bg-primary-soft hover:text-primary-soft-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:min-h-9"
                      >
                        {s}
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}

            {job.benefits && job.benefits.length > 0 && (
              <section aria-labelledby="benefits" className="mt-10">
                <h2 id="benefits" className={sectionTitle}>Benefits</h2>
                <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
                  {job.benefits.map((b, i) => (
                    <li key={i} className="flex items-start gap-2.5 rounded-md border border-line bg-surface px-3.5 py-3 text-sm leading-relaxed text-ink-2 shadow-xs">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" strokeWidth={2.5} aria-hidden="true" />
                      <span className="min-w-0 break-words"><InlineMarkdown text={b} /></span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <div className="mt-12 grid gap-4 sm:grid-cols-2">
              <Card as="section" aria-labelledby="job-source" padding="none" className="p-5">
                <h2 id="job-source" className="flex items-center gap-2 text-[15px] font-bold text-ink">
                  <ShieldCheck className="h-4 w-4 text-ink-4" aria-hidden="true" /> Where this listing came from
                </h2>
                <div className="mt-3"><SourceTrustBadge source={job.source} /></div>
                <p className="mt-2.5 text-[13px] leading-relaxed text-ink-3">{trustMeta.tooltip}</p>
              </Card>

              {/* "Report this job" — user-driven trust signal. Pre-filling the
                  subject + body with the job id keeps the friction near zero. */}
              <Card as="section" aria-labelledby="report-job" padding="none" className="flex flex-col p-5">
                <h2 id="report-job" className="flex items-center gap-2 text-[15px] font-bold text-ink">
                  <Flag className="h-4 w-4 text-ink-4" aria-hidden="true" /> See something off?
                </h2>
                <p className="mt-2.5 text-[13px] leading-relaxed text-ink-3">
                  Spam, scam, fake employer, broken apply link — let us know and we&rsquo;ll review within 24h.
                </p>
                {/* Masked viewers' report emails identify the job by ID/URL
                    only — putting the employer in the subject would leak it. */}
                <a
                  href={`mailto:hello@remotejobs44.com?subject=${encodeURIComponent(`Report job: ${job.title}${showCompany ? ` at ${job.company}` : ''}`)}&body=${encodeURIComponent(`Job ID: ${job.id}\nURL: ${baseUrl}/jobs/${job.id}\n\nWhat's wrong with this listing?\n`)}`}
                  className={cn(buttonVariants({ variant: 'secondary', size: 'sm' }), 'mt-4 self-start max-sm:h-11')}
                >
                  <Flag className="h-3.5 w-3.5" aria-hidden="true" /> Report this listing
                </a>
              </Card>
            </div>

            <nav aria-label="Keep exploring" className="mt-4 flex flex-col gap-2 rounded-lg bg-surface-2 p-2 sm:flex-row">
              {job.category && job.category !== 'other' && (
                <Link
                  href={`/jobs?category=${encodeURIComponent(job.category)}`}
                  className="group flex min-h-[48px] flex-1 items-center justify-between gap-3 rounded-md px-3.5 text-sm font-semibold text-ink transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <span className="flex items-center gap-2.5">
                    <Briefcase className="h-4 w-4 text-primary-ink" aria-hidden="true" />
                    More {catMeta.label} roles
                  </span>
                  <ArrowRight className="h-4 w-4 text-ink-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transform-none" aria-hidden="true" />
                </Link>
              )}
              {/* Returns to the listing the visitor came from (same search,
                  filters and page) when there is one; /jobs otherwise. */}
              <BackToJobsLink
                className="group flex min-h-[48px] flex-1 items-center justify-between gap-3 rounded-md px-3.5 text-sm font-semibold text-ink transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span className="flex items-center gap-2.5">
                  <ArrowLeft className="h-4 w-4 text-primary-ink" aria-hidden="true" />
                  Back to Jobs
                </span>
              </BackToJobsLink>
            </nav>
          </div>
        </div>
      </Container>
    </div>
  );
}
