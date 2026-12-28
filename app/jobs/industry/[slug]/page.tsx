// app/jobs/industry/[slug]/page.tsx
// Programmatic SEO landing page per industry vertical (fintech, ai, saas, etc).
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { INDUSTRIES } from '@/lib/seo-extra';
import { CATEGORIES, SKILLS } from '@/lib/seo-slices';
import { buildSliceFaqs } from '@/lib/seo-faqs';
import { landingTitle, topicListing } from '@/lib/jobs/landing';
import { INDUSTRY_TERMS, topicSearch } from '@/lib/jobs/landing-terms';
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
  return INDUSTRIES.find(i => i.slug === slug.toLowerCase());
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const i = find((await params).slug);
  if (!i) return {};
  const heading = `Remote ${i.label} Jobs`;
  // The count and month, or the plain title if the jobs cannot be read just now.
  const counted = await topicListing(INDUSTRY_TERMS[i.slug]).then(listing => landingTitle(heading, listing.total), () => null);
  const title = counted ?? heading;
  const socialTitle = `${title} | RiveTalent AI`;
  const description = `${i.blurb} New listings are added every few hours.`;
  const url = `${BASE}/jobs/industry/${i.slug}`;
  const ogImage = `${BASE}/api/og?title=${encodeURIComponent(`Remote ${i.label} Jobs`)}&subtitle=${encodeURIComponent('Open positions on RiveTalent AI')}`;
  return {
    title, description,
    alternates: { canonical: url },
    openGraph: { title: socialTitle, description, url, type: 'website', images: [{ url: ogImage, width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image', title: socialTitle, description, images: [ogImage] },
  };
}

export default async function IndustryPage({ params }: { params: Promise<{ slug: string }> }) {
  const i = find((await params).slug);
  if (!i) notFound();

  const topic = INDUSTRY_TERMS[i.slug];
  const { jobs, summary } = await topicListing(topic);

  const siblings = INDUSTRIES.filter(x => x.slug !== i.slug).slice(0, 5);
  const topCategories = CATEGORIES.slice(0, 3);
  const topSkills = SKILLS.slice(0, 3);
  const relatedLinks = [
    ...siblings.map(x => ({ label: `Remote ${x.label}`, href: `/jobs/industry/${x.slug}` })),
    ...topCategories.map(c => ({ label: `Remote ${c.label}`, href: `/jobs/category/${c.slug}` })),
    ...topSkills.map(s => ({ label: s.label, href: `/jobs/skill/${s.slug}` })),
  ];

  return (
    <SliceListing
      title={`Remote ${i.label} Jobs`}
      blurb={i.blurb}
      jobs={jobs}
      summary={summary}
      browse={[{ label: `Search more ${i.label} jobs`, href: topicSearch(topic, i.label) }]}
      breadcrumbs={[
        { name: 'Home',     href: '/'     },
        { name: 'Jobs',     href: '/jobs' },
        { name: i.label,    href: `/jobs/industry/${i.slug}` },
      ]}
      faqs={buildSliceFaqs('industry', i.label)}
      relatedLinks={relatedLinks}
      photo={slicePhoto('industry', i.slug)}
    />
  );
}
