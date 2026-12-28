// app/companies/[slug]/page.tsx — Per-company landing page.
//
// Branded search ("Stripe remote jobs", "Notion careers") is one of the
// highest-intent SEO queries on a remote-jobs board. Before this page
// existed those queries hit /jobs?q=Stripe which is robots-disallowed
// (and was client-rendered), so the entire branded-search surface was
// dead. Per-company pages with Organization JSON-LD let Google show
// site-links + Knowledge Panel entries for each employer we list.
import { cache } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createAdminSupabaseClient, createServerSupabaseClient } from '@/lib/supabase/server';
import { getRequesterPlan, canSeeCompanyName } from '@/lib/auth/requester-plan';
import { notExpired, NOT_FLAGGED } from '@/lib/jobs-visibility';
import { companySlug } from '@/lib/company-slug';
import { statedLocation } from '@/lib/jobs/location-disclosure';
import { BreadcrumbJsonLd } from '@/components/seo/BreadcrumbJsonLd';
import { formatRelativeDate, formatSalary } from '@/lib/utils';
import { Container } from '@/components/ui/primitives';
import { buttonVariants } from '@/components/ui/Button';
import { BackLink } from '@/components/marketing/MarketingHero';
import { ProGate } from '@/components/marketing/ProGate';

const BASE = 'https://www.rivetalent.com';
export const dynamic = 'force-dynamic';
export const dynamicParams = true;

interface JobRow {
  id:           string;
  title:        string;
  company:      string;
  location:     string | null;
  posted_at:    string | null;
  salary_min:   number | null;
  salary_max:   number | null;
  currency:     string | null;
  apply_url:    string | null;
}

// Wrapped in React cache() so generateMetadata and the page body share ONE
// query per request instead of each running the wide ILIKE-limit-200 + JS
// slug filter independently (two Supabase round-trips per company-page hit).
const findCompany = cache(async (slug: string): Promise<{ name: string; jobs: JobRow[]; total: number } | null> => {
  // Length cap + character whitelist. URL slugs come from companySlug()
  // which only emits [a-z0-9-]; anything beyond that shape can't match
  // a real company entry, and an unbounded ILIKE pattern from a crafted
  // URL has no useful purpose. Reject early.
  if (!slug || slug.length > 100 || !/^[a-z0-9-]+$/.test(slug)) return null;

  const supabase = createAdminSupabaseClient();
  // Two-step lookup:
  //   1) Pull a manageable window of active jobs whose lowered+slugified
  //      company name might match the URL slug. PostgREST doesn't
  //      support functional indexes via the JS client, so we approximate
  //      with a wide ILIKE then filter precisely in JS.
  //   2) Filter to exact slug match, count, and pick the most common
  //      spelling as the display name.
  //
  // Performance: with the existing jobs(company) index this should be
  // fast even at 50k jobs (the ILIKE is bounded by the slug length).
  //
  // The whitelist above means the slug can never contain `%`, `_`, or
  // `\` — so no extra escape pass is needed before constructing the
  // ILIKE pattern. The intentional `-` → `%` swap is the only wildcard
  // transformation.
  const likeStub = slug.replace(/-/g, '%');
  const { data } = await supabase
    .from('jobs')
    .select('id, title, company, location, posted_at, salary_min, salary_max, currency, apply_url')
    .eq('is_active', true)
    .or(notExpired())
    .or(NOT_FLAGGED)
    .ilike('company', `%${likeStub}%`)
    .order('posted_at', { ascending: false })
    .limit(200);

  const rows = (data ?? []) as JobRow[];
  const matches = rows.filter(r => companySlug(r.company ?? '') === slug);
  if (matches.length === 0) return null;

  // Pick the most-frequent spelling of the company name as the canonical
  // display name. ATS feeds sometimes ship the same employer as "Stripe"
  // and "Stripe Inc"; we use whichever appears more often.
  const counts = new Map<string, number>();
  for (const r of matches) counts.set(r.company, (counts.get(r.company) ?? 0) + 1);
  let name = matches[0].company;
  let best = 0;
  for (const [n, c] of counts) if (c > best) { best = c; name = n; }

  return { name, jobs: matches.slice(0, 30), total: matches.length };
});

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const plan = await getRequesterPlan(await createServerSupabaseClient());
  if (!canSeeCompanyName(plan)) {
    return {
      title: 'Employer profile | RiveTalent AI',
      description: 'Employer profiles are available to RiveTalent AI Pro subscribers.',
      robots: { index: false, follow: false },
    };
  }
  const found = await findCompany((await params).slug);
  if (!found) {
    return { title: 'Company not found | RemoteJobs44' };
  }
  const title = `${found.name} Remote Jobs (${found.total} open) | RemoteJobs44`;
  const description = `${found.total} open remote jobs at ${found.name}. Browse active listings and apply directly — RemoteJobs44.`;
  const url = `${BASE}/companies/${(await params).slug}`;
  const ogImage = `${BASE}/api/og?title=${encodeURIComponent(`${found.name} Remote Jobs`)}&company=${encodeURIComponent(found.name)}&subtitle=${encodeURIComponent(`${found.total} open positions`)}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: 'website', images: [{ url: ogImage, width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image', title, description, images: [ogImage] },
  };
}

export default async function CompanyPage({ params }: { params: Promise<{ slug: string }> }) {
  const plan = await getRequesterPlan(await createServerSupabaseClient());
  if (!canSeeCompanyName(plan)) {
    return (
      <ProGate title="Employer profile">
        Employer names and company profiles are available with Pro monthly and annual plans.
      </ProGate>
    );
  }
  const found = await findCompany((await params).slug);
  if (!found) notFound();

  const { name, jobs, total } = found;
  const url = `${BASE}/companies/${(await params).slug}`;

  // Organization schema — lets Google build a Knowledge Panel entry +
  // sitelinks for branded queries. We don't have logo / sameAs / founding
  // year per company, so the schema is the minimum honest set.
  const orgJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name,
    url,
  };

  // ItemList of the open positions, scoped to this company. Google
  // sometimes surfaces a JobPostingCarousel for these.
  const itemList = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `Remote jobs at ${name}`,
    numberOfItems: jobs.length,
    itemListElement: jobs.map((j, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: `${BASE}/jobs/${j.id}`,
      name: j.title,
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd).replace(/</g, '\\u003c') }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList).replace(/</g, '\\u003c') }}
      />
      <BreadcrumbJsonLd
        items={[
          { name: 'Home',      href: '/'           },
          { name: 'Companies', href: '/companies'  },
          { name,              href: `/companies/${(await params).slug}` },
        ]}
      />

      <Container className="max-w-[960px] pb-14 pt-5 sm:pb-24 sm:pt-10">
        <BackLink href="/companies" className="-ml-0.5">All companies</BackLink>
        <div className="mt-4 flex items-center gap-4 sm:mt-6 sm:gap-6">
          <span aria-hidden="true" className="grid h-16 w-16 shrink-0 place-items-center rounded-lg bg-navy text-[28px] font-extrabold text-white sm:h-20 sm:w-20 sm:text-[34px] dark:bg-surface-3">
            {name[0]?.toUpperCase() ?? '?'}
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="text-display-2 font-extrabold text-ink [overflow-wrap:anywhere]">{name}</h1>
            <p className="tabular mt-1 text-md text-ink-3 sm:mt-2">{total} open remote {total === 1 ? 'role' : 'roles'}</p>
          </div>
        </div>

        {/* Job list */}
        <ul className="mt-8 divide-y divide-line border-y border-line sm:mt-12">
          {jobs.map(j => {
            const salary = formatSalary(j.salary_min ?? undefined, j.salary_max ?? undefined, j.currency ?? 'USD');
            const place = statedLocation(j.location);
            return (
              <li key={j.id}>
                <Link href={`/jobs/${j.id}`}
                  className="group flex flex-col gap-x-8 gap-y-1 rounded-sm py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:flex-row sm:items-baseline sm:justify-between sm:py-5">
                  <div className="min-w-0">
                    <h2 className="text-pretty text-md font-bold leading-snug tracking-[-0.015em] text-ink transition-colors group-hover:text-primary-ink">{j.title}</h2>
                    {(place || j.posted_at) && (
                      <p className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-sm text-ink-3">
                        {place && <span className="min-w-0">{place}</span>}
                        {j.posted_at && <span className="text-ink-4">{formatRelativeDate(j.posted_at)}</span>}
                      </p>
                    )}
                  </div>
                  {salary && <p className="tabular shrink-0 text-base font-semibold text-ink-2">{salary}</p>}
                </Link>
              </li>
            );
          })}
        </ul>

        {/* Footer nav back into the SEO surface */}
        <nav aria-labelledby="explore-more" className="mt-11 sm:mt-14">
          <h2 id="explore-more" className="text-xl font-extrabold tracking-[-0.025em] text-ink">Explore more</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/companies" className={buttonVariants({ variant: 'secondary', size: 'md' })}>
              All companies
            </Link>
            <Link href="/jobs/category/engineering" className={buttonVariants({ variant: 'secondary', size: 'md' })}>
              Remote Engineering Jobs
            </Link>
            <Link href="/jobs/category/design" className={buttonVariants({ variant: 'secondary', size: 'md' })}>
              Remote Design Jobs
            </Link>
            <Link href="/jobs" className={buttonVariants({ variant: 'secondary', size: 'md' })}>
              Browse all jobs
            </Link>
          </div>
        </nav>
      </Container>
    </>
  );
}
