// app/jobs/open-to/[country]/page.tsx — Remote jobs whose ads say they hire in
// one country, or worldwide. Unlike /jobs/country, this reads each job's hiring
// answer, not the words in its location.
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { findCountry, inPlace } from '@/lib/seo-slices';
import { OPEN_TO_COUNTRIES, openToCountry, type OpenToCountry } from '@/lib/jobs/open-to';
import { landingTitle, openToListing, SPECIAL_PAGES } from '@/lib/jobs/landing';
import { SliceListing } from '@/components/jobs/SliceListing';
import { slicePhoto } from '@/components/jobs/slice-photos';

const BASE = 'https://www.rivetalent.com';

// Rendered on the first visit, then kept and refreshed every three hours.
// Nothing here runs during a build.
export const dynamic = 'force-static';
export const revalidate = 10800;

export function generateStaticParams() {
  return [];
}

// /jobs/country knows the United States as "usa".
const countrySlug = (slug: string) => slug === 'us' ? 'usa' : slug;
const headingFor = (country: OpenToCountry) => `Remote Jobs Open to People ${inPlace(country.name)}`;

export async function generateMetadata({ params }: { params: Promise<{ country: string }> }): Promise<Metadata> {
  const country = openToCountry((await params).country);
  if (!country) return {};
  const heading = headingFor(country);
  // The count and month, or the plain title if the jobs cannot be read just now.
  const counted = await openToListing(country.code).then(listing => landingTitle(heading, listing.total), () => null);
  const title = counted ?? heading;
  const socialTitle = `${title} | RiveTalent AI`;
  const description = `Remote jobs whose ads say they hire people living ${inPlace(country.name)}, plus jobs open worldwide.`;
  const url = `${BASE}/jobs/open-to/${country.slug}`;
  const ogImage = `${BASE}/api/og?title=${encodeURIComponent(heading)}&subtitle=${encodeURIComponent('Open positions on RiveTalent AI')}`;
  return {
    title, description,
    alternates: { canonical: url },
    openGraph: { title: socialTitle, description, url, type: 'website', images: [{ url: ogImage, width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image', title: socialTitle, description, images: [ogImage] },
  };
}

export default async function OpenToPage({ params }: { params: Promise<{ country: string }> }) {
  const country = openToCountry((await params).country);
  if (!country) notFound();

  const { jobs, summary, ready } = await openToListing(country.code);
  if (!ready) notFound();

  const place = countrySlug(country.slug);
  const siblings = OPEN_TO_COUNTRIES.filter(c => c.group === country.group && c.slug !== country.slug).slice(0, 5);
  const relatedLinks = [
    ...siblings.map(c => ({ label: `Open to people ${inPlace(c.name)}`, href: `/jobs/open-to/${c.slug}` })),
    ...(findCountry(place) ? [{ label: `Jobs ${inPlace(country.name)}`, href: `/jobs/country/${place}` }] : []),
    ...SPECIAL_PAGES,
  ];

  return (
    <SliceListing
      title={headingFor(country)}
      blurb={`Remote jobs whose ads say they hire people living ${inPlace(country.name)}, plus jobs open worldwide. Jobs that don’t say where they hire are left out.`}
      jobs={jobs}
      summary={summary}
      browse={[{ label: 'See all jobs open to you', href: `/jobs?from=${country.slug}` }]}
      breadcrumbs={[
        { name: 'Home',       href: '/'     },
        { name: 'Jobs',       href: '/jobs' },
        { name: country.name, href: `/jobs/open-to/${country.slug}` },
      ]}
      relatedLinks={relatedLinks}
      photo={slicePhoto('country', place)}
    />
  );
}
