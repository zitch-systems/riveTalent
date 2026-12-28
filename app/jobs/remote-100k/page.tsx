// app/jobs/remote-100k/page.tsx — Landing page: Remote Jobs Paying $100K+.
import type { Metadata } from 'next';
import { unstable_cache } from 'next/cache';
import { connection } from 'next/server';
import { CATEGORIES } from '@/lib/seo-slices';
import { landingTitle, highSalaryListing, SPECIAL_PAGES } from '@/lib/jobs/landing';
import { SliceListing } from '@/components/jobs/SliceListing';

const BASE = 'https://www.rivetalent.com';
const HEADING = 'Remote Jobs Paying $100K+';
const PATH = '/jobs/remote-100k';

// Rendered on each visit from a shared read that is kept for three hours.
// A page with no path parameters would otherwise be built during deploys,
// and builds must not read the live database.
const read = unstable_cache(() => highSalaryListing(), ['landing-remote-100k-v1'], { revalidate: 10800, tags: ['jobs', 'jobs-landing'] });

export async function generateMetadata(): Promise<Metadata> {
  // The count and month, or the plain title if the jobs cannot be read just now.
  await connection();
  const counted = await read().then(listing => landingTitle(HEADING, listing.total), () => null);
  const title = counted ?? HEADING;
  const socialTitle = `${title} | RiveTalent AI`;
  const description = 'Remote jobs with a listed salary that reaches $100,000 or more in US dollars.';
  const url = `${BASE}${PATH}`;
  const ogImage = `${BASE}/api/og?title=${encodeURIComponent(HEADING)}&subtitle=${encodeURIComponent('Open positions on RiveTalent AI')}`;
  return {
    title, description,
    alternates: { canonical: url },
    openGraph: { title: socialTitle, description, url, type: 'website', images: [{ url: ogImage, width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image', title: socialTitle, description, images: [ogImage] },
  };
}

export default async function Remote100kPage() {
  await connection();
  const { jobs, summary } = await read();

  const relatedLinks = [
    ...SPECIAL_PAGES.filter(page => page.href !== PATH),
    ...CATEGORIES.slice(0, 5).map(c => ({ label: `Remote ${c.label}`, href: `/jobs/category/${c.slug}` })),
  ];

  return (
    <SliceListing
      title={HEADING}
      blurb="Remote jobs whose top listed salary is at least $100,000. Salaries are in US dollars, as listed in the ad."
      jobs={jobs}
      summary={summary}
      browse={[
        { label: 'See jobs paying $100K to $150K', href: '/jobs?salary=100-150' },
        { label: 'See jobs paying $150K+', href: '/jobs?salary=150-999' },
      ]}
      breadcrumbs={[
        { name: 'Home', href: '/' },
        { name: 'Jobs', href: '/jobs' },
        { name: '$100K+', href: PATH },
      ]}
      relatedLinks={relatedLinks}
    />
  );
}
