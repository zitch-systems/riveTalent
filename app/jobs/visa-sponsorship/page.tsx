// app/jobs/visa-sponsorship/page.tsx — Landing page: Jobs with Visa Sponsorship.
import type { Metadata } from 'next';
import { unstable_cache } from 'next/cache';
import { connection } from 'next/server';
import { CATEGORIES } from '@/lib/seo-slices';
import { landingTitle, visaListing, SPECIAL_PAGES } from '@/lib/jobs/landing';
import { SliceListing } from '@/components/jobs/SliceListing';

const BASE = 'https://www.rivetalent.com';
const HEADING = 'Jobs with Visa Sponsorship';
const PATH = '/jobs/visa-sponsorship';

// Rendered on each visit from a shared read that is kept for three hours.
// A page with no path parameters would otherwise be built during deploys,
// and builds must not read the live database.
const read = unstable_cache(() => visaListing(), ['landing-visa-sponsorship-v1'], { revalidate: 10800, tags: ['jobs', 'jobs-landing'] });

export async function generateMetadata(): Promise<Metadata> {
  // The count and month, or the plain title if the jobs cannot be read just now.
  await connection();
  const counted = await read().then(listing => landingTitle(HEADING, listing.total), () => null);
  const title = counted ?? HEADING;
  const socialTitle = `${title} | RiveTalent AI`;
  const description = 'Jobs whose ads say the employer sponsors a visa or work permit.';
  const url = `${BASE}${PATH}`;
  const ogImage = `${BASE}/api/og?title=${encodeURIComponent(HEADING)}&subtitle=${encodeURIComponent('Open positions on RiveTalent AI')}`;
  return {
    title, description,
    alternates: { canonical: url },
    openGraph: { title: socialTitle, description, url, type: 'website', images: [{ url: ogImage, width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image', title: socialTitle, description, images: [ogImage] },
  };
}

export default async function VisaSponsorshipPage() {
  await connection();
  const { jobs, summary } = await read();

  const relatedLinks = [
    ...SPECIAL_PAGES.filter(page => page.href !== PATH),
    ...CATEGORIES.slice(0, 5).map(c => ({ label: `Remote ${c.label}`, href: `/jobs/category/${c.slug}` })),
  ];

  return (
    <SliceListing
      title={HEADING}
      blurb="These ads say the employer sponsors a visa or work permit. Check the terms in the ad and with the employer before you apply."
      jobs={jobs}
      summary={summary}
      browse={[
        { label: 'See all jobs with visa sponsorship', href: '/jobs?workplace=relocation&visa=1' },
      ]}
      breadcrumbs={[
        { name: 'Home', href: '/' },
        { name: 'Jobs', href: '/jobs' },
        { name: 'Visa sponsorship', href: PATH },
      ]}
      relatedLinks={relatedLinks}
    />
  );
}
