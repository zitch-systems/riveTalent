// app/courses/page.tsx — Free courses from other providers, grouped by field.
import type { Metadata } from 'next';
import Link from 'next/link';
import { CourseList } from '@/components/courses/CourseList';
import { MarketingHero } from '@/components/marketing/MarketingHero';
import { MarketingSection } from '@/components/marketing/MarketingSection';
import { BreadcrumbJsonLd } from '@/components/seo/BreadcrumbJsonLd';
import { buttonVariants } from '@/components/ui/Button';

export const dynamic = 'force-static';

const BASE = 'https://www.rivetalent.com';
const DESCRIPTION = 'Free-to-study courses for remote work in support, sales, design, software, data and more, linked straight to each provider.';

export const metadata: Metadata = {
  title: 'Free courses for remote work',
  description: DESCRIPTION,
  alternates: { canonical: `${BASE}/courses` },
  openGraph: {
    title: 'Free courses for remote work',
    description: DESCRIPTION,
    url: `${BASE}/courses`,
    type: 'website',
  },
};

export default function CoursesPage() {
  return (
    <>
      <BreadcrumbJsonLd items={[{ name: 'Home', href: '/' }, { name: 'Courses', href: '/courses' }]} />
      <MarketingHero
        title="Free courses for remote work"
        lead="Learn a skill for the job you want. Pick a field, or search for a tool or topic."
      />

      <MarketingSection className="pt-0 sm:pt-0">
        <p className="mb-6 max-w-2xl text-base leading-relaxed text-ink-3">
          These courses belong to their providers, are free to study and open on the provider’s site. Check the price and length there before you start, because they can change.
        </p>
        <CourseList />
      </MarketingSection>

      <MarketingSection tone="surface" aria-labelledby="courses-rive-ai">
        <h2 id="courses-rive-ai" className="text-balance text-display-2 font-extrabold text-ink">Not sure what to learn?</h2>
        <p className="mt-3 max-w-[56ch] text-fluid-lead text-ink-3">Upload your CV and Rive AI shows which skills the jobs you want ask for.</p>
        <Link href="/rive-ai" className={buttonVariants({ size: 'lg', className: 'mt-6 max-sm:w-full' })}>Open Rive AI</Link>
      </MarketingSection>
    </>
  );
}
