// app/jobs/entry-level/page.tsx — Landing page: Remote Entry-Level Jobs.
import type { Metadata } from 'next';
import { unstable_cache } from 'next/cache';
import { connection } from 'next/server';
import { CATEGORIES } from '@/lib/seo-slices';
import { landingTitle, entryLevelListing, SPECIAL_PAGES } from '@/lib/jobs/landing';
import { SliceListing } from '@/components/jobs/SliceListing';

const BASE = 'https://www.rivetalent.com';
const HEADING = 'Remote Entry-Level Jobs';
const PATH = '/jobs/entry-level';

// Rendered on each visit from a shared read that is kept for three hours.
// A page with no path parameters would otherwise be built during deploys,
// and builds must not read the live database.
const read = unstable_cache(() => entryLevelListing(), ['landing-entry-level-v1'], { revalidate: 10800, tags: ['jobs', 'jobs-landing'] });

export async function generateMetadata(): Promise<Metadata> {
  // The count and month, or the plain title if the jobs cannot be read just now.
  await connection();
  const counted = await read().then(listing => landingTitle(HEADING, listing.total), () => null);
  const title = counted ?? HEADING;
  const socialTitle = `${title} | RiveTalent AI`;
  const description = 'Remote entry-level jobs for people starting out, with new listings added every few hours.';
  const url = `${BASE}${PATH}`;
  const ogImage = `${BASE}/api/og?title=${encodeURIComponent(HEADING)}&subtitle=${encodeURIComponent('Open positions on RiveTalent AI')}`;
  return {
    title, description,
    alternates: { canonical: url },
    openGraph: { title: socialTitle, description, url, type: 'website', images: [{ url: ogImage, width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image', title: socialTitle, description, images: [ogImage] },
  };
}

export default async function EntryLevelPage() {
  await connection();
  const { jobs, summary } = await read();

  const relatedLinks = [
    ...SPECIAL_PAGES.filter(page => page.href !== PATH),
    ...CATEGORIES.slice(0, 5).map(c => ({ label: `Remote ${c.label}`, href: `/jobs/category/${c.slug}` })),
  ];

  return (
    <SliceListing
      title={HEADING}
      blurb="Remote jobs marked as entry level, for people who are starting out. Read each ad to see what experience it asks for."
      jobs={jobs}
      summary={summary}
      browse={[
        { label: 'See all entry-level jobs', href: '/jobs?level=entry' },
      ]}
      breadcrumbs={[
        { name: 'Home', href: '/' },
        { name: 'Jobs', href: '/jobs' },
        { name: 'Entry level', href: PATH },
      ]}
      relatedLinks={relatedLinks}
    />
  );
}
