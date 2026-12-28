// app/jobs/city/[slug]/page.tsx
// City-level landing pages — "Remote Jobs in Lagos / Nairobi / Cape Town /..."
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CITIES } from '@/lib/seo-extra';
import { COUNTRIES, CATEGORIES, findCountry, inPlace } from '@/lib/seo-slices';
import { buildSliceFaqs } from '@/lib/seo-faqs';
import { landingTitle, placeLinks, placeListing } from '@/lib/jobs/landing';
import { CITY_COUNTRY } from '@/lib/jobs/landing-terms';
import { placeTerms } from '@/lib/jobs/region-terms';
import { SliceListing } from '@/components/jobs/SliceListing';
import { slicePhoto } from '@/components/jobs/slice-photos';

const BASE = 'https://www.rivetalent.com';

// Rendered on the first visit, then kept and refreshed every three hours.
// Nothing here runs during a build: 123 of these pages querying at once is what
// overloaded the database on every deploy.
export const dynamic = 'force-static';
export const revalidate = 10800;

export function generateStaticParams() {
  return [];
}

function find(slug: string) {
  return CITIES.find(c => c.slug === slug.toLowerCase());
}

function cityBlurb(c: typeof CITIES[number]) {
  const country = findCountry(CITY_COUNTRY[c.slug])!.label;
  return `Remote jobs whose listed location names ${c.label}, then ${country}, then worldwide work. Confirm hiring eligibility with the employer.`;
}

// Few remote jobs name a city, so the city's own come first, then those in
// its country, then those open worldwide.
function cityListing(c: typeof CITIES[number]) {
  const country = CITY_COUNTRY[c.slug];
  return placeListing([[c.label], placeTerms(country)!], inPlace(findCountry(country)!.label));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const c = find((await params).slug);
  if (!c) return {};
  const heading = `Remote Jobs in ${c.label}`;
  // The count and month, or the plain title if the jobs cannot be read just now.
  const counted = await cityListing(c).then(listing => landingTitle(heading, listing.total), () => null);
  const title = counted ?? `${heading} | Work from Home for Global Companies`;
  const socialTitle = counted ? `${counted} | RiveTalent AI` : title;
  const description = cityBlurb(c);
  const url = `${BASE}/jobs/city/${c.slug}`;
  const ogImage = `${BASE}/api/og?title=${encodeURIComponent(`Remote Jobs in ${c.label}`)}&subtitle=${encodeURIComponent('Open positions on RiveTalent AI')}`;
  return {
    title, description,
    alternates: { canonical: url },
    openGraph: { title: socialTitle, description, url, type: 'website', images: [{ url: ogImage, width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image', title: socialTitle, description, images: [ogImage] },
  };
}

export default async function CityPage({ params }: { params: Promise<{ slug: string }> }) {
  const c = find((await params).slug);
  if (!c) notFound();

  const country = CITY_COUNTRY[c.slug];
  const where = inPlace(findCountry(country)!.label);
  const listing = await cityListing(c);

  const siblings = CITIES.filter(x => x.slug !== c.slug).slice(0, 5);
  const topCountries = COUNTRIES.slice(0, 4);
  const topCategories = CATEGORIES.slice(0, 3);
  const relatedLinks = [
    ...siblings.map(x => ({ label: `Jobs in ${x.label}`, href: `/jobs/city/${x.slug}` })),
    ...topCountries.map(co => ({ label: `Jobs ${inPlace(co.label)}`, href: `/jobs/country/${co.slug}` })),
    ...topCategories.map(cat => ({ label: `Remote ${cat.label}`, href: `/jobs/category/${cat.slug}` })),
  ];

  return (
    <SliceListing
      title={`Remote Jobs in ${c.label}`}
      blurb={cityBlurb(c)}
      jobs={listing.jobs}
      summary={listing.summary}
      browse={placeLinks(listing, `See all jobs ${where}`, `/jobs?country=${country}`)}
      breadcrumbs={[
        { name: 'Home',    href: '/'     },
        { name: 'Jobs',    href: '/jobs' },
        { name: c.label,   href: `/jobs/city/${c.slug}` },
      ]}
      faqs={buildSliceFaqs('city', c.label)}
      relatedLinks={relatedLinks}
      photo={slicePhoto('city', c.slug)}
    />
  );
}
