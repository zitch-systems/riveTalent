// app/companies/[slug]/page.tsx — one employer's open roles, for Pro members.
import { cache } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { getRequesterPlan, canSeeCompanyName } from '@/lib/auth/requester-plan';
import { COMPANY_PAGE, companyJobs } from '@/lib/jobs/companies';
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

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> };

// Shared by the metadata and the page, so each visit reads once.
const findCompany = cache(companyJobs);

function pageNumber(page: string | undefined): number {
  return Math.min(1000, Math.max(1, Math.floor(Number(page)) || 1));
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const plan = await getRequesterPlan(await createServerSupabaseClient());
  if (!canSeeCompanyName(plan)) {
    return {
      title: 'Employer profile',
      description: 'Employer profiles are available to RiveTalent AI Pro subscribers.',
      robots: { index: false, follow: false },
    };
  }
  const found = await findCompany((await params).slug, pageNumber((await searchParams).page));
  if (!found) {
    return { title: 'Company not found' };
  }
  const title = `Jobs at ${found.name} (${found.total} open)`;
  const description = `${found.total} open ${found.total === 1 ? 'role' : 'roles'} at ${found.name}.`;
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

export default async function CompanyPage({ params, searchParams }: Props) {
  const plan = await getRequesterPlan(await createServerSupabaseClient());
  if (!canSeeCompanyName(plan)) {
    return (
      <ProGate title="Employer profile">
        Employer names and company profiles are available with Pro monthly and annual plans.
      </ProGate>
    );
  }
  const { slug } = await params;
  const page = pageNumber((await searchParams).page);
  const found = await findCompany(slug, page);
  if (!found) notFound();

  const { name, jobs, total } = found;
  const url = `${BASE}/companies/${slug}`;
  const pages = Math.ceil(total / COMPANY_PAGE);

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
          { name,              href: `/companies/${slug}` },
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
            <p className="tabular mt-1 text-md text-ink-3 sm:mt-2">{total} open {total === 1 ? 'role' : 'roles'}</p>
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

        {pages > 1 && (
          <nav aria-label="Pages of roles" className="mt-6 flex items-center justify-between gap-4">
            {page > 1
              ? <Link href={page === 2 ? `/companies/${slug}` : `/companies/${slug}?page=${page - 1}`} className={buttonVariants({ variant: 'secondary', size: 'md' })}>Newer roles</Link>
              : <span />}
            <p className="tabular text-sm text-ink-3">Page {page} of {pages}</p>
            {page < pages
              ? <Link href={`/companies/${slug}?page=${page + 1}`} className={buttonVariants({ variant: 'secondary', size: 'md' })}>Older roles</Link>
              : <span />}
          </nav>
        )}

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
