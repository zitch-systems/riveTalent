// app/jobs/skill/[slug]/page.tsx — Per-skill SEO landing page.
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SKILLS, CATEGORIES, findSkill } from '@/lib/seo-slices';
import { buildSliceFaqs } from '@/lib/seo-faqs';
import { landingTitle, topicListing } from '@/lib/jobs/landing';
import { SKILL_TERMS, topicSearch } from '@/lib/jobs/landing-terms';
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

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const skill = findSkill((await params).slug);
  if (!skill) return {};
  const heading = `Remote ${skill.label} Jobs`;
  // The count and month, or the plain title if the jobs cannot be read just now.
  const counted = await topicListing(SKILL_TERMS[skill.slug]).then(listing => landingTitle(heading, listing.total), () => null);
  const title = counted ?? heading;
  const socialTitle = `${title} | RiveTalent AI`;
  const description = `${skill.blurb} New listings are added every few hours.`;
  const url = `${BASE}/jobs/skill/${skill.slug}`;
  const ogImage = `${BASE}/api/og?title=${encodeURIComponent(`Remote ${skill.label} Jobs`)}&subtitle=${encodeURIComponent('Open positions on RiveTalent AI')}`;
  return {
    title, description,
    alternates: { canonical: url },
    openGraph: { title: socialTitle, description, url, type: 'website', images: [{ url: ogImage, width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image', title: socialTitle, description, images: [ogImage] },
  };
}

export default async function SkillPage({ params }: { params: Promise<{ slug: string }> }) {
  const skill = findSkill((await params).slug);
  if (!skill) notFound();

  const topic = SKILL_TERMS[skill.slug];
  const { jobs, summary } = await topicListing(topic);

  // Sibling skills + 3 top categories — feed PageRank back into the SEO
  // surface so each skill page isn't an internal-link dead-end.
  const siblings = SKILLS.filter(s => s.slug !== skill.slug).slice(0, 6);
  const topCategories = CATEGORIES.slice(0, 3);
  const relatedLinks = [
    ...siblings.map(s => ({ label: s.label, href: `/jobs/skill/${s.slug}` })),
    ...topCategories.map(c => ({ label: `Remote ${c.label}`, href: `/jobs/category/${c.slug}` })),
  ];

  return (
    <SliceListing
      title={`Remote ${skill.label} Jobs`}
      blurb={skill.blurb}
      jobs={jobs}
      summary={summary}
      browse={[{ label: `Search more ${skill.label} jobs`, href: topicSearch(topic, skill.label) }]}
      breadcrumbs={[
        { name: 'Home',       href: '/'     },
        { name: 'Jobs',       href: '/jobs' },
        { name: skill.label,  href: `/jobs/skill/${skill.slug}` },
      ]}
      faqs={buildSliceFaqs('skill', skill.label)}
      relatedLinks={relatedLinks}
      photo={slicePhoto('skill', skill.slug)}
    />
  );
}
