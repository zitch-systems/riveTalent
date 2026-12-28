// app/jobs/city/page.tsx — City hub index.
//
// Parent index for the per-city landing pages (/jobs/city/[slug]). Gives the
// city tree a single crawlable hub with descriptive internal links + an
// ItemList so each city page gets a sitewide anchor instead of living only in
// the sitemap.
import type { Metadata } from 'next';
import { PhotoIndex } from '@/components/jobs/PhotoIndex';
import { CITIES } from '@/lib/seo-extra';
import { BreadcrumbJsonLd } from '@/components/seo/BreadcrumbJsonLd';

const BASE = 'https://www.rivetalent.com';

export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: 'Remote Jobs by City — Lagos, Nairobi, Accra, Cairo & More',
  description: `Remote jobs for ${CITIES.length} African cities — Lagos, Abuja, Nairobi, Accra, Cairo, Cape Town and more.`,
  alternates: { canonical: `${BASE}/jobs/city` },
  openGraph: {
    title: 'Remote Jobs by City | RiveTalent AI',
    description: 'Remote jobs for Lagos, Nairobi, Accra, Cairo, Cape Town, Kigali and more.',
    url: `${BASE}/jobs/city`,
    type: 'website',
  },
};

const ITEMLIST_JSONLD = {
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  name: 'Remote Jobs by City',
  numberOfItems: CITIES.length,
  itemListElement: CITIES.map((c, idx) => ({
    '@type': 'ListItem',
    position: idx + 1,
    url: `${BASE}/jobs/city/${c.slug}`,
    name: `Remote Jobs in ${c.label}`,
  })),
};

export default function CityHub() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(ITEMLIST_JSONLD).replace(/</g, '\\u003c') }}
      />
      <BreadcrumbJsonLd
        items={[
          { name: 'Home', href: '/'          },
          { name: 'Jobs', href: '/jobs'      },
          { name: 'City', href: '/jobs/city' },
        ]}
      />

      <PhotoIndex
        kind="city"
        crumb="City"
        title={<><span className="whitespace-nowrap">Remote Jobs</span> by City</>}
        lead={`Remote jobs for ${CITIES.length} African cities. Each page starts with jobs that name the city, then its country, then those open worldwide.`}
        items={CITIES}
        nameFor={{ before: 'Remote Jobs in' }}
      />
    </>
  );
}
