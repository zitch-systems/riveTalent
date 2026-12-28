// app/jobs/industry/page.tsx — Industry hub index.
//
// The per-industry landing pages (/jobs/industry/[slug]) previously had no
// parent index — they were reachable only from the sitemap, which passes no
// internal anchor signal. This page gives the whole industry tree a single
// crawlable hub with descriptive links + an ItemList, so PageRank flows into
// each vertical and users can browse them.
import type { Metadata } from 'next';
import { PhotoIndex } from '@/components/jobs/PhotoIndex';
import { INDUSTRIES } from '@/lib/seo-extra';
import { BreadcrumbJsonLd } from '@/components/seo/BreadcrumbJsonLd';

const BASE = 'https://www.rivetalent.com';

export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: 'Remote Jobs by Industry — Fintech, AI, SaaS, Crypto & More | RiveTalent AI',
  description: `Browse 70,000+ remote jobs across ${INDUSTRIES.length} industries — fintech, AI & ML, SaaS, crypto, e-commerce, health tech and more. Apply from Nigeria, Africa & worldwide.`,
  alternates: { canonical: `${BASE}/jobs/industry` },
  openGraph: {
    title: 'Remote Jobs by Industry | RiveTalent AI',
    description: 'Explore remote roles by industry vertical — fintech, AI, SaaS, crypto, e-commerce, climate and more.',
    url: `${BASE}/jobs/industry`,
    type: 'website',
  },
};

const ITEMLIST_JSONLD = {
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  name: 'Remote Jobs by Industry',
  numberOfItems: INDUSTRIES.length,
  itemListElement: INDUSTRIES.map((i, idx) => ({
    '@type': 'ListItem',
    position: idx + 1,
    url: `${BASE}/jobs/industry/${i.slug}`,
    name: `Remote ${i.label} Jobs`,
  })),
};

export default function IndustryHub() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(ITEMLIST_JSONLD).replace(/</g, '\\u003c') }}
      />
      <BreadcrumbJsonLd
        items={[
          { name: 'Home',     href: '/'              },
          { name: 'Jobs',     href: '/jobs'          },
          { name: 'Industry', href: '/jobs/industry' },
        ]}
      />

      <PhotoIndex
        kind="industry"
        crumb="Industry"
        title={<><span className="whitespace-nowrap">Remote Jobs</span> by Industry</>}
        lead={`Explore remote roles by industry vertical. Each hub aggregates live openings from global companies hiring across ${INDUSTRIES.length} sectors — open to candidates in Nigeria, across Africa, and worldwide.`}
        items={INDUSTRIES}
        nameFor={{ before: 'Remote', after: 'Jobs' }}
      />
    </>
  );
}
