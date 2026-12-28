// app/jobs/category/[slug]/page.tsx
// Programmatic SEO landing page for each job category. Server-rendered with
// per-slug metadata so Google / Bing / AI search engines can index each one.
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { CATEGORIES, findCategory, SKILLS } from '@/lib/seo-slices';
import { buildSliceFaqs } from '@/lib/seo-faqs';
import { landingTitle, categoryListing } from '@/lib/jobs/landing';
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
  const cat = findCategory((await params).slug);
  if (!cat) return {};
  const heading = `Remote ${cat.label} Jobs`;
  // The count and month, or the plain title if the jobs cannot be read just now.
  const counted = await categoryListing(cat.slug).then(listing => landingTitle(heading, listing.total), () => null);
  const title = counted ?? heading;
  const socialTitle = `${title} | RiveTalent AI`;
  const description = `${cat.blurb} New listings are added every few hours.`;
  const url = `${BASE}/jobs/category/${cat.slug}`;
  // The share card names the page's own subject.
  const ogImage = `${BASE}/api/og?title=${encodeURIComponent(`Remote ${cat.label} Jobs`)}&subtitle=${encodeURIComponent('Open positions on RiveTalent AI')}`;
  return {
    title, description,
    alternates: { canonical: url },
    openGraph: { title: socialTitle, description, url, type: 'website', images: [{ url: ogImage, width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image', title: socialTitle, description, images: [ogImage] },
  };
}

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug;
  // Audit caught users hitting /jobs/category/all expecting "show all
  // categories" — quietly redirect to the canonical /jobs listing so
  // the link works instead of 404'ing.
  if (slug === 'all') redirect('/jobs');
  const cat = findCategory(slug);
  if (!cat) notFound();

  const { jobs, summary } = await categoryListing(cat.slug);

  // 5 sibling categories + 4 skills, so PageRank flows back into the SEO
  // surface. Skills are sampled from the top of the catalogue (the most
  // searched-for ones); over time we could tailor per category.
  const siblings = CATEGORIES.filter(c => c.slug !== cat.slug).slice(0, 5);
  const topSkills = SKILLS.slice(0, 4);
  const relatedLinks = [
    ...siblings.map(c => ({ label: `Remote ${c.label}`, href: `/jobs/category/${c.slug}` })),
    ...topSkills.map(s => ({ label: s.label, href: `/jobs/skill/${s.slug}` })),
  ];

  return (
    <SliceListing
      title={`Remote ${cat.label} Jobs`}
      blurb={cat.blurb}
      jobs={jobs}
      summary={summary}
      browse={[{ label: `See all ${cat.label} jobs`, href: `/jobs?category=${cat.slug}` }]}
      breadcrumbs={[
        { name: 'Home',     href: '/'     },
        { name: 'Jobs',     href: '/jobs' },
        { name: cat.label,  href: `/jobs/category/${cat.slug}` },
      ]}
      faqs={buildSliceFaqs('category', cat.label)}
      relatedLinks={relatedLinks}
      photo={slicePhoto('category', cat.slug)}
    />
  );
}
