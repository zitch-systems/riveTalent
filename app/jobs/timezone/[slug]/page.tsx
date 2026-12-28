// app/jobs/timezone/[slug]/page.tsx — Per-timezone SEO landing page.
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { TIMEZONES, REGIONS, CATEGORIES, findTimezone, inPlace } from '@/lib/seo-slices';
import { buildSliceFaqs } from '@/lib/seo-faqs';
import { landingTitle, placeLinks, placeListing } from '@/lib/jobs/landing';
import { timezoneTerms } from '@/lib/jobs/region-terms';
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

function timezoneBlurb(label: string) {
  return `Remote jobs whose listed location is in ${label}, then jobs listed as worldwide. Confirm working hours with the employer.`;
}

function timezoneListing(slug: string) {
  return placeListing([timezoneTerms(slug)!], 'in this time zone');
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const tz = findTimezone((await params).slug);
  if (!tz) return {};
  const heading = `Remote Jobs — ${tz.label}`;
  // The count and month, or the plain title if the jobs cannot be read just now.
  const counted = await timezoneListing(tz.slug).then(listing => landingTitle(heading, listing.total), () => null);
  const title = counted ?? heading;
  const socialTitle = `${title} | RiveTalent AI`;
  const description = timezoneBlurb(tz.label);
  const url = `${BASE}/jobs/timezone/${tz.slug}`;
  const ogImage = `${BASE}/api/og?title=${encodeURIComponent(`Remote jobs — ${tz.label.split(' (')[0]}`)}&subtitle=${encodeURIComponent('Open positions on RiveTalent AI')}`;
  return {
    title, description,
    alternates: { canonical: url },
    openGraph: { title: socialTitle, description, url, type: 'website', images: [{ url: ogImage, width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image', title: socialTitle, description, images: [ogImage] },
  };
}

export default async function TimezonePage({ params }: { params: Promise<{ slug: string }> }) {
  const tz = findTimezone((await params).slug);
  if (!tz) notFound();

  const listing = await timezoneListing(tz.slug);

  const siblings = TIMEZONES.filter(t => t.slug !== tz.slug).slice(0, 5);
  const topRegions = REGIONS.slice(0, 3);
  const topCategories = CATEGORIES.slice(0, 3);
  const relatedLinks = [
    ...siblings.map(t => ({ label: t.label.split(' (')[0], href: `/jobs/timezone/${t.slug}` })),
    ...topRegions.map(r => ({ label: `Jobs ${inPlace(r.label)}`, href: `/jobs/region/${r.slug}` })),
    ...topCategories.map(c => ({ label: `Remote ${c.label}`, href: `/jobs/category/${c.slug}` })),
  ];

  return (
    <SliceListing
      title={`Remote Jobs — ${tz.label}`}
      blurb={timezoneBlurb(tz.label)}
      jobs={listing.jobs}
      summary={listing.summary}
      browse={placeLinks(listing, 'See all jobs in this time zone', `/jobs?timezone=${tz.slug.toUpperCase()}`)}
      breadcrumbs={[
        { name: 'Home',                          href: '/'     },
        { name: 'Jobs',                          href: '/jobs' },
        { name: tz.label.split(' (')[0],         href: `/jobs/timezone/${tz.slug}` },
      ]}
      faqs={buildSliceFaqs('timezone', tz.label.split(' (')[0])}
      relatedLinks={relatedLinks}
      photo={slicePhoto('timezone', tz.slug)}
    />
  );
}
