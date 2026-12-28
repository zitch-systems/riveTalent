// app/jobs/region/[slug]/page.tsx — Per-region SEO landing page.
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { REGIONS, COUNTRIES, CATEGORIES, findRegion, inPlace } from '@/lib/seo-slices';
import { buildSliceFaqs } from '@/lib/seo-faqs';
import { placeLinks, placeListing } from '@/lib/jobs/landing';
import { placeTerms } from '@/lib/jobs/region-terms';
import { SliceListing } from '@/components/jobs/SliceListing';
import { slicePhoto } from '@/components/jobs/slice-photos';

const BASE = 'https://www.rivetalent.com';

function regionBlurb(label: string, worldwide: boolean) {
  return worldwide
    ? 'Remote roles whose listed location mentions worldwide work. Confirm any restrictions with the employer.'
    : `Remote roles whose listed location is ${inPlace(label)}, then roles open worldwide. Confirm hiring eligibility with the employer.`;
}

// Rendered on the first visit, then kept and refreshed every three hours.
// Nothing here runs during a build: 123 of these pages querying at once is what
// overloaded the database on every deploy.
export const dynamic = 'force-static';
export const revalidate = 10800;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const region = findRegion((await params).slug);
  if (!region) return {};
  const title = `Remote Jobs ${inPlace(region.label)}`;
  const description = regionBlurb(region.label, region.slug === 'worldwide');
  // /jobs/region/worldwide and /jobs/country/worldwide are the same query
  // (fully-remote, open to anyone) and shipped identical titles/H1s, competing
  // for the same term. Point this one's canonical at the country variant so the
  // duplicate consolidates onto a single indexed URL instead of cannibalising.
  const url = region.slug === 'worldwide'
    ? `${BASE}/jobs/country/worldwide`
    : `${BASE}/jobs/region/${region.slug}`;
  const ogImage = `${BASE}/api/og?title=${encodeURIComponent(`Remote Jobs ${inPlace(region.label)}`)}&subtitle=${encodeURIComponent('Open positions on RiveTalent AI')}`;
  return {
    title, description,
    alternates: { canonical: url },
    openGraph: { title: `${title} | RiveTalent AI`, description, url, type: 'website', images: [{ url: ogImage, width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image', title: `${title} | RiveTalent AI`, description, images: [ogImage] },
  };
}

export default async function RegionPage({ params }: { params: Promise<{ slug: string }> }) {
  const region = findRegion((await params).slug);
  if (!region) notFound();
  const worldwide = region.slug === 'worldwide';

  const terms = worldwide ? null : placeTerms(region.slug);
  const listing = await placeListing(terms ? [terms] : [], inPlace(region.label));

  const siblings = REGIONS.filter(r => r.slug !== region.slug).slice(0, 5);
  const topCountries = COUNTRIES.slice(0, 4);
  const topCategories = CATEGORIES.slice(0, 3);
  const relatedLinks = [
    ...siblings.map(r => ({ label: `Jobs ${inPlace(r.label)}`, href: `/jobs/region/${r.slug}` })),
    ...topCountries.map(c => ({ label: `Jobs ${inPlace(c.label)}`, href: `/jobs/country/${c.slug}` })),
    ...topCategories.map(c => ({ label: `Remote ${c.label}`, href: `/jobs/category/${c.slug}` })),
  ];

  return (
    <SliceListing
      title={`Remote Jobs ${inPlace(region.label)}`}
      blurb={regionBlurb(region.label, worldwide)}
      jobs={listing.jobs}
      summary={listing.summary}
      browse={placeLinks(listing, `See all jobs ${inPlace(region.label)}`, `/jobs?region=${region.slug}`)}
      breadcrumbs={[
        { name: 'Home',        href: '/'     },
        { name: 'Jobs',        href: '/jobs' },
        { name: region.label,  href: `/jobs/region/${region.slug}` },
      ]}
      faqs={buildSliceFaqs('region', region.label)}
      relatedLinks={relatedLinks}
      photo={slicePhoto('region', region.slug)}
    />
  );
}
