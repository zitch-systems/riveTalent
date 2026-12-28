// app/companies/page.tsx — Companies directory (Server Component).
//
// Previously a 'use client' page that fetched /api/companies in a useEffect,
// so crawlers and AI indexers saw only a loading skeleton — the entire
// directory (hundreds of internal links to /companies/[slug]) was invisible
// to search. Now the aggregation runs server-side and the full list ships in
// the initial HTML; the search box is a thin client island over that data.
import type { Metadata } from 'next';
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { getRequesterPlan, canSeeCompanyName } from '@/lib/auth/requester-plan';
import { Building2 } from 'lucide-react';
import { CompaniesDirectory, type Company } from '@/components/companies/CompaniesDirectory';
import { BreadcrumbJsonLd } from '@/components/seo/BreadcrumbJsonLd';
import { Container } from '@/components/ui/primitives';
import { MarketingHero } from '@/components/marketing/MarketingHero';
import { ProGate } from '@/components/marketing/ProGate';

const BASE = 'https://www.rivetalent.com';

// Re-aggregate every 5 minutes (matches the old /api/companies revalidate) so
// fresh ingests surface without rebuilding on every request.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Remote Companies Hiring Worldwide',
  description: 'Browse remote-first companies hiring worldwide on RiveTalent AI and explore their open roles — filter by name and see live role counts.',
  alternates: { canonical: `${BASE}/companies` },
  openGraph: {
    title: 'Remote Companies Hiring | RiveTalent AI',
    description: 'Explore remote-first companies actively hiring and their open roles.',
    url: `${BASE}/companies`,
    type: 'website',
  },
};

async function fetchCompanies(): Promise<Company[]> {
  try {
    const supabase = createAdminSupabaseClient();
    // Server-side GROUP BY via the companies_aggregate() RPC — returns the
    // complete, sorted employer list (PostgREST's 1000-row cap would otherwise
    // truncate a raw select to ~75 of the ~950 companies).
    const { data, error } = await supabase.rpc('companies_aggregate');
    if (error) throw new Error(error.message);
    return (data ?? []).map((r: any) => ({
      name:       r.name,
      logo:       r.logo ?? r.name?.[0]?.toUpperCase() ?? '?',
      jobCount:   Number(r.job_count ?? 0),
      categories: r.categories ?? [],
      featured:   !!r.featured,
    }));
  } catch {
    return [];
  }
}

export default async function CompaniesPage() {
  const plan = await getRequesterPlan(await createServerSupabaseClient());
  if (!canSeeCompanyName(plan)) {
    return (
      <ProGate title="Employer directory">
        Employer names and company profiles are available with Pro monthly and annual plans.
      </ProGate>
    );
  }
  const companies = await fetchCompanies();

  const itemList = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Companies Hiring Remotely',
    url: `${BASE}/companies`,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: companies.length,
      itemListElement: companies.slice(0, 50).map((c, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: c.name,
      })),
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList).replace(/</g, '\\u003c') }}
      />
      <BreadcrumbJsonLd
        items={[
          { name: 'Home',      href: '/'          },
          { name: 'Companies', href: '/companies' },
        ]}
      />

      <MarketingHero
        pill="Employer directory"
        pillIcon={<Building2 />}
        title="Companies hiring remotely"
        lead={companies.length > 0
          ? `${companies.length} companies actively posting remote jobs`
          : 'Explore companies actively posting remote jobs'}
        containerClassName="max-w-[1360px]"
      />

      <Container size="wide" className="pb-20 sm:pb-28">
        <CompaniesDirectory companies={companies} />
      </Container>
    </>
  );
}
