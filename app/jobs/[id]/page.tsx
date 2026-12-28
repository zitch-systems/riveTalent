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
// A blur in the browser would hide nothing: the name would still sit in the
// tab title, view-source and the structured data for everyone.
import { notFound } from 'next/navigation';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { AlertTriangle, ChevronRight, Lock } from 'lucide-react';
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import { canSeePaidFields, canSeeCompanyName } from '@/lib/auth/requester-plan';
import { getJobDetailRow, getExpiredJobMeta, getRequesterPlanCached } from '@/lib/jobs/job-detail';
import { HIDDEN_COMPANY_LABEL, publicSkills, scrubCompanyIdentity, UNNAMED_COMPANY } from '@/lib/jobs/company-mask';
import { confirmedSkills } from '@/lib/jobs/skills';
import { applyPageUrl } from '@/lib/jobs/apply-url';
import { cn, capitalize, formatRelativeDate, formatSalary, isNewJob, CATEGORY_META } from '@/lib/utils';
import { normalizeJobDescription, jobDescriptionToHtml, plainLine } from '@/lib/job-description';
import { skillSlug } from '@/lib/seo-slices';
import { getSourceTrust, SOURCE_TRUST, type SourceTrust } from '@/lib/source-trust';
import { JobActionsCard } from '@/components/jobs/JobActionsCard';
import { BackToJobsLink } from '@/components/jobs/BackToJobsLink';
import { SourceTrustBadge } from '@/components/jobs/SourceTrustBadge';
import { CompanyLogo } from '@/components/jobs/CompanyLogo';
import { JobDescription, InlineMarkdown } from '@/components/jobs/JobDescription';
import { PlacePhoto, PlaceTime } from '@/components/jobs/PlaceClock';
import { jobPhoto } from '@/components/jobs/slice-photos';
import { BreadcrumbJsonLd } from '@/components/seo/BreadcrumbJsonLd';
import { StatusScreen } from '@/components/system/StatusScreen';
import { Container } from '@/components/ui/primitives';
import { buttonVariants } from '@/components/ui/Button';
import officeWalk from '@/public/images/scenes/office-walk.jpg';
import { companySlug } from '@/lib/company-slug';
import { hiringLocationDisclosure, statedLocation } from '@/lib/jobs/location-disclosure';
import { hiringLabel, jobHiring } from '@/lib/jobs/hiring-countries';
import { ApplyFromCheck } from '@/components/jobs/ApplyFromCheck';
import type { Job } from '@/lib/types';
import { renderTime } from '@/lib/render-time';

// NOTE: this route renders dynamically (the plan check reads cookies), so a
// page-level `revalidate` export has no effect here. The 5-minute caching
// lives in lib/jobs/job-detail.ts via unstable_cache — that's what stops the
// job row from being re-fetched per request / per crawler hit.

async function fetchJob(id: string): Promise<{ job: Job; showCompany: boolean; named: boolean; trust: SourceTrust } | null> {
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
    const seeCompany = canSeeCompanyName(requesterPlan);
    const named = data.company !== UNNAMED_COMPANY;
    const showCompany = seeCompany && named;
    const scrub = (t: string): string => (seeCompany ? t : scrubCompanyIdentity(t, data.company));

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
      applyUrl   = applyPageUrl(paid?.apply_url) ?? undefined;
      applyEmail = paid?.apply_email ?? undefined;
    }
    const skills = confirmedSkills(data);
    // Map snake_case DB row → camelCase Job. Mirrors transformJob in
    // /api/jobs/route.ts but maps `posted_at → posted` (the field name the
    // Job type and downstream components actually use; the API route's
    // `postedAt` aliasing was a latent bug producing Invalid Date strings).
    const job: Job = {
      id:            data.id,
      title:         scrub(plainLine(data.title)),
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
      ...jobHiring(data),
      salaryMin:     data.salary_min ?? undefined,
      salaryMax:     data.salary_max ?? undefined,
      currency:      data.currency ?? 'USD',
      location:      data.location ?? 'Location not specified',
      timezone:      data.timezone ?? undefined,
      description:   scrub(data.description ?? ''),
      requirements:  Array.isArray(data.requirements) ? data.requirements.map((r: any) => scrub(String(r))) : undefined,
      skills:        seeCompany ? skills : publicSkills(skills, data.company),
      benefits:      Array.isArray(data.benefits) ? data.benefits.map((b: any) => scrub(String(b))) : undefined,
      applyUrl,
      applyEmail,
      posted:        data.posted_at ?? data.created_at ?? new Date().toISOString(),
      expires:       data.expires_at ?? undefined,
      featured:      data.featured ?? false,
      isNew:         isNewJob(data.posted_at),
      source:        data.source ?? 'manual',
      sourceUrl:     seeCompany ? (data.source_url ?? undefined) : undefined,
      remote:        data.remote ?? true,
    };
  return { job, showCompany, named, trust: getSourceTrust(data.source, data.source_url) };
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

const sectionTitle = 'text-xl font-extrabold tracking-[-0.025em] text-ink sm:text-2xl';
const textLink = 'font-semibold text-primary-ink underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';

function Fact({ label, children, sub, muted = false }: { label: string; children: ReactNode; sub?: ReactNode; muted?: boolean }) {
  return (
    <div className="min-w-0 border-b border-line py-3 pr-4 lg:py-4">
      <dt className="text-sm text-ink-3">{label}</dt>
      <dd className={cn('mt-0.5 break-words text-md font-bold leading-snug tracking-[-0.015em]', muted ? 'font-medium text-ink-3' : 'text-ink')}>
        {children}
        {sub && <span className="mt-0.5 block text-sm font-medium tracking-normal text-ink-3">{sub}</span>}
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
    <StatusScreen
      photo={officeWalk}
      photoClassName="object-[24%_50%]"
      title={<>{safeTitle}{showCompany && company && <> at {company}</>} is no longer accepting applications</>}
      description="This role has been filled or has expired. Other remote roles are live right now, so keep your search moving."
      actions={
        <>
          <Link href="/jobs" className={buttonVariants({ size: 'lg' })}>Browse live remote jobs</Link>
          {showCompany && company && (
            <Link href={`/companies/${companySlug(company)}`} className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
              More roles at {company}
            </Link>
          )}
        </>
      }
    />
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
          showCompany={expired.company !== UNNAMED_COMPANY && canSeeCompanyName(await getRequesterPlanCached())}
        />
      );
    }
    notFound();
  }
  const { job, showCompany, named, trust } = result;

  const catMeta = CATEGORY_META[job.category] ?? CATEGORY_META.other;
  const salary = job.salaryText || formatSalary(job.salaryMin, job.salaryMax, job.currency) || 'Salary not listed';
  const locationInfo = hiringLocationDisclosure(job.location, job.remote);
  // Where the employer hires from, when the ad says. Otherwise the plain
  // eligibility note stays.
  const hiringKnown = job.hiringScope === 'worldwide' || job.hiringScope === 'listed';
  const hiringHeading = hiringKnown ? hiringLabel({ scope: job.hiringScope ?? 'unknown', label: job.hiringLabel ?? null }) : locationInfo.label;
  const hiringUncertain = !hiringKnown && locationInfo.uncertain;
  // The location said nothing but the ad text did (found by the hiring check).
  const hiringDetail = hiringKnown && locationInfo.uncertain
    ? (job.hiringScope === 'worldwide'
      ? 'The location field is blank, but the ad text says people can work from anywhere. Confirm any exceptions with the employer.'
      : `The location field is blank, but the ad text says the employer hires in ${job.hiringLabel}. Check the employer posting for details.`)
    : locationInfo.detail;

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
       + `${job.location ? ` (${job.location})` : ''}. View details and apply on RiveTalent AI.`;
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
                  : job.type === 'internship' ? 'INTERN'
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
  const arrangementExtras = job.relocationSupported && job.visaSponsorship ? 'Relocation and visa support'
    : job.relocationSupported ? 'Relocation support'
    : job.visaSponsorship ? 'Visa sponsorship'
    : undefined;
  const hasDescription = !!job.description && job.description.trim().length > 40;

  // The place the listing names and its local time, or else the kind of work.
  // Shown once per screen size: behind the title on phones, above the Apply
  // panel from lg. Same `sizes`, so a browser only ever fetches one file.
  const photo = jobPhoto(job.category, job.location);
  const renderedAt = renderTime();
  const scene = (eager: boolean) => (
    <PlacePhoto
      photo={photo}
      timeZone={photo.clock?.timeZone}
      renderedAt={renderedAt}
      {...(eager ? { loading: 'eager' as const, fetchPriority: 'high' as const } : {})}
      sizes="(min-width: 1024px) 360px, 100vw"
    />
  );

  return (
    <div>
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

      <Container className="pb-12 sm:pb-20">
        <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[auto_auto_1fr] lg:gap-x-14 xl:gap-x-20">
          {/* Title and employer (or the server-decided mask). Apply, save and
              share stay in the JobActionsCard client island, so the paywall
              gating is unchanged. */}
          <header className="relative isolate -mx-5 flex min-h-[236px] flex-col justify-end text-white sm:-mx-6 sm:min-h-[300px] lg:mx-0 lg:min-h-0 lg:text-ink">
            <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden bg-navy lg:hidden">
              {scene(true)}
            </div>
            <div className="bg-shade px-5 pb-5 pt-24 sm:px-6 sm:pb-7 lg:bg-none lg:px-0 lg:pb-8 lg:pt-10">
              <nav aria-label="Breadcrumb">
                <ol className="flex min-w-0 items-center gap-1.5 text-sm text-white/85 lg:text-ink-3">
                  <li className="shrink-0">
                    <Link href="/" className="-my-1 rounded-sm py-1 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current">Home</Link>
                  </li>
                  <li aria-hidden="true" className="shrink-0"><ChevronRight className="h-3.5 w-3.5" /></li>
                  <li className="shrink-0">
                    <Link href="/jobs" className="-my-1 rounded-sm py-1 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current">Jobs</Link>
                  </li>
                  {/* The title is right below, so phones leave out the last crumb. */}
                  <li aria-hidden="true" className="hidden shrink-0 sm:block"><ChevronRight className="h-3.5 w-3.5" /></li>
                  <li className="hidden min-w-0 truncate font-semibold sm:block" aria-current="page">{job.title}</li>
                </ol>
              </nav>
              <h1 className={cn('mt-2 text-balance break-words font-extrabold lg:mt-5', job.title.length > 56 ? 'text-display-3 lg:text-3xl' : 'text-display-2')}>{job.title}</h1>
              {/* Entitled requesters (Pro and admin) get the real name in plain
                  text; everyone else an explicit "Employer name with Pro"
                  (job.company already holds the placeholder label, see fetchJob). */}
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-base text-white/90 lg:mt-3 lg:text-md lg:text-ink-3">
                {showCompany ? (
                  <span className="flex min-w-0 items-center gap-2.5 font-semibold text-white lg:text-ink">
                    <CompanyLogo src={job.logo} company={job.company} size={32} decorative />
                    {job.company}
                  </span>
                ) : named ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Employer name with Pro
                  </span>
                ) : <span>Employer not named</span>}
                {photo.clock && <span className="tabular lg:hidden"><PlaceTime {...photo.clock} /></span>}
              </div>
            </div>
          </header>

          <dl className="grid grid-cols-2 sm:grid-cols-3 lg:border-t lg:border-line">
            <Fact label="Pay" muted={salary === 'Salary not listed'}>{salary}</Fact>
            <Fact label="Location" sub={job.timezone}>{statedLocation(job.location) ?? 'Not stated'}</Fact>
            <Fact label="Arrangement" sub={arrangementExtras}>{workplaceLabel}</Fact>
            <Fact label="Job type">{capitalize(job.type)}</Fact>
            <Fact label="Level">{job.level ? capitalize(job.level) : 'Not stated'}</Fact>
            <Fact label="Posted">{formatRelativeDate(job.posted)}</Fact>
          </dl>

          {/* Actions come before the description in reading order; from lg they
              sit in the right column and stay in view. */}
          <aside aria-label="Apply and save" className="pt-5 lg:sticky lg:top-24 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:mt-10 lg:self-start lg:pt-0">
            <div className="relative hidden h-[170px] overflow-hidden rounded-t-xl bg-navy lg:block">
              {scene(false)}
              {photo.clock && (
                <p className="tabular absolute inset-x-0 bottom-0 bg-shade-tile px-6 pb-3.5 pt-12 text-md font-semibold text-white">
                  <PlaceTime {...photo.clock} />
                </p>
              )}
            </div>
            {/* Apply / save / share / admin / CV helper — all interactive, one
                client island. Paywall gating + apply behaviour preserved. */}
            <JobActionsCard job={job} />
          </aside>

          <div className="min-w-0 pt-7 lg:col-start-1 lg:pt-9">
            {/* A tinted note only when the eligible countries are unknown. */}
            <section aria-labelledby="hiring-location" className={cn(hiringUncertain && 'rounded-lg bg-warning-soft p-4 text-warning-ink sm:p-5')}>
              <h2 id="hiring-location" className={cn('flex items-center gap-2 text-md font-bold tracking-[-0.015em]', !hiringUncertain && 'text-ink')}>
                {hiringUncertain && <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />}
                {hiringHeading}
              </h2>
              <p className={cn('mt-1 max-w-[62ch] break-words text-base leading-relaxed', !hiringUncertain && 'text-ink-3')}>{hiringDetail}</p>
              <ApplyFromCheck
                scope={job.hiringScope ?? 'unknown'}
                countries={job.hiringCountries ?? []}
                label={job.hiringLabel ?? null}
                movingHelp={!!(job.relocationSupported || job.visaSponsorship)}
              />
            </section>

            <section aria-labelledby="about-role" className="mt-9 sm:mt-12">
              <h2 id="about-role" className={sectionTitle}>About the role</h2>
              {hasDescription ? (
                <JobDescription text={job.description} className="mt-4" />
              ) : (
                <p className="mt-3 max-w-[62ch] text-base leading-relaxed text-ink-3">
                  Full description is on the company&rsquo;s site. Use the <strong className="text-ink">apply button</strong> to view the listing and apply.
                </p>
              )}
            </section>

            {job.requirements && job.requirements.length > 0 && (
              <section aria-labelledby="requirements" className="mt-9 sm:mt-12">
                <h2 id="requirements" className={sectionTitle}>Requirements</h2>
                <ul className="mt-3 divide-y divide-line border-t border-line">
                  {job.requirements.map((r, i) => (
                    <li key={i} className="break-words py-3 text-base leading-relaxed text-ink-2"><InlineMarkdown text={r} /></li>
                  ))}
                </ul>
              </section>
            )}

            {job.skills && job.skills.length > 0 && (
              <section aria-labelledby="skills" className="mt-9 sm:mt-12">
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
                        className="inline-flex min-h-11 items-center rounded-full border border-line-strong bg-surface px-4 text-sm font-semibold text-ink-2 transition-colors duration-150 hover:border-primary/50 hover:text-primary-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        {s}
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}

            {job.benefits && job.benefits.length > 0 && (
              <section aria-labelledby="benefits" className="mt-9 sm:mt-12">
                <h2 id="benefits" className={sectionTitle}>Benefits</h2>
                <ul className="mt-3 divide-y divide-line border-t border-line">
                  {job.benefits.map((b, i) => (
                    <li key={i} className="break-words py-3 text-base leading-relaxed text-ink-2"><InlineMarkdown text={b} /></li>
                  ))}
                </ul>
              </section>
            )}

            <div className="mt-10 grid gap-x-12 gap-y-7 border-t border-line pt-7 sm:mt-14 sm:grid-cols-2">
              <section aria-labelledby="job-source">
                <h2 id="job-source" className="text-md font-bold tracking-[-0.015em] text-ink">Where this listing came from</h2>
                <div className="mt-2.5"><SourceTrustBadge trust={trust} /></div>
                <p className="mt-2.5 text-sm leading-relaxed text-ink-3">{SOURCE_TRUST[trust].text}</p>
              </section>

              {/* "Report this job" — user-driven trust signal. Pre-filling the
                  subject + body with the job id keeps the friction near zero. */}
              <section aria-labelledby="report-job">
                <h2 id="report-job" className="text-md font-bold tracking-[-0.015em] text-ink">See something off?</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-3">
                  Spam, a scam, a fake employer or a broken apply link: let us know and we&rsquo;ll review it within 24 hours.
                </p>
                {/* Masked viewers' report emails identify the job by ID/URL
                    only — putting the employer in the subject would leak it. */}
                <a
                  href={`mailto:hello@rivetalent.com?subject=${encodeURIComponent(`Report job: ${job.title}${showCompany ? ` at ${job.company}` : ''}`)}&body=${encodeURIComponent(`Job ID: ${job.id}\nURL: ${baseUrl}/jobs/${job.id}\n\nWhat's wrong with this listing?\n`)}`}
                  className={cn(textLink, 'inline-flex min-h-11 items-center text-base')}
                >
                  Report this listing
                </a>
              </section>
            </div>

            <nav aria-label="Keep exploring" className="mt-6 flex flex-col gap-3 sm:mt-10 sm:flex-row">
              {job.category && job.category !== 'other' && (
                <Link href={`/jobs?category=${encodeURIComponent(job.category)}`} className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
                  More {catMeta.label} roles
                </Link>
              )}
              {/* Returns to the listing the visitor came from (same search,
                  filters and page) when there is one; /jobs otherwise. */}
              <BackToJobsLink className={buttonVariants({ variant: 'ghost', size: 'lg' })}>Back to jobs</BackToJobsLink>
            </nav>
          </div>
        </div>
      </Container>
    </div>
  );
}
