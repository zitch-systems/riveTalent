// app/jobs/country/[slug]/page.tsx
// Per-country SEO landing page. We can't 100% match jobs to specific
// countries (most postings are "Worldwide"), so we filter to anywhere-friendly
// jobs and frame the page around the candidate's country eligibility.
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { COUNTRIES, REGIONS, CATEGORIES, findCountry, inPlace } from '@/lib/seo-slices';
import { buildSliceFaqs } from '@/lib/seo-faqs';
import { landingTitle, placeLinks, placeListing } from '@/lib/jobs/landing';
import { placeTerms } from '@/lib/jobs/region-terms';
import { SliceListing } from '@/components/jobs/SliceListing';
import { slicePhoto } from '@/components/jobs/slice-photos';

const BASE = 'https://www.rivetalent.com';

function countryBlurb(label: string, worldwide: boolean) {
  return worldwide
    ? 'Remote roles whose listed location mentions worldwide work. The wording may contain exceptions; confirm restrictions with the employer.'
    : `Roles whose listed location mentions ${label} or worldwide work. Confirm hiring eligibility with the employer.`;
}

// The filter on /jobs knows the United States as "us".
const filterSlug = (slug: string) => slug === 'usa' ? 'us' : slug;

function countryListing(country: { slug: string; label: string }) {
  const terms = country.slug === 'worldwide' ? null : placeTerms(filterSlug(country.slug));
  return placeListing(terms ? [terms] : [], inPlace(country.label));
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
  const country = findCountry((await params).slug);
  if (!country) return {};
  const heading = `Remote Jobs ${inPlace(country.label)}`;
  // The count and month, or the plain title if the jobs cannot be read just now.
  const counted = await countryListing(country).then(listing => landingTitle(heading, listing.total), () => null);
  const title = counted ?? heading;
  const socialTitle = `${title} | RiveTalent AI`;
  const description = countryBlurb(country.label, country.slug === 'worldwide');
  const url = `${BASE}/jobs/country/${country.slug}`;
  const ogImage = `${BASE}/api/og?title=${encodeURIComponent(`Remote Jobs ${inPlace(country.label)}`)}&subtitle=${encodeURIComponent('Open positions on RiveTalent AI')}`;
  return {
    title, description,
    alternates: { canonical: url },
    openGraph: { title: socialTitle, description, url, type: 'website', images: [{ url: ogImage, width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image', title: socialTitle, description, images: [ogImage] },
  };
}

export default async function CountryPage({ params }: { params: Promise<{ slug: string }> }) {
  const country = findCountry((await params).slug);
  if (!country) notFound();
  const worldwide = country.slug === 'worldwide';

  const place = filterSlug(country.slug);
  const listing = await countryListing(country);

  const siblings = COUNTRIES.filter(c => c.slug !== country.slug).slice(0, 5);
  const topRegions = REGIONS.slice(0, 3);
  const topCategories = CATEGORIES.slice(0, 3);
  const relatedLinks = [
    ...siblings.map(c => ({ label: `Jobs ${inPlace(c.label)}`, href: `/jobs/country/${c.slug}` })),
    ...topRegions.map(r => ({ label: `Jobs ${inPlace(r.label)}`, href: `/jobs/region/${r.slug}` })),
    ...topCategories.map(c => ({ label: `Remote ${c.label}`, href: `/jobs/category/${c.slug}` })),
  ];

  return (
    <SliceListing
      title={`Remote Jobs ${inPlace(country.label)}`}
      blurb={countryBlurb(country.label, worldwide)}
      jobs={listing.jobs}
      summary={listing.summary}
      browse={placeLinks(listing, `See all jobs ${inPlace(country.label)}`, `/jobs?country=${place}`)}
      breadcrumbs={[
        { name: 'Home',         href: '/'     },
        { name: 'Jobs',         href: '/jobs' },
        { name: country.label,  href: `/jobs/country/${country.slug}` },
      ]}
      faqs={buildSliceFaqs('country', country.label)}
      relatedLinks={relatedLinks}
      photo={slicePhoto('country', country.slug)}
    />
  );
}
