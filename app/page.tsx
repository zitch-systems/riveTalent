// app/page.tsx — RiveTalent AI landing, wired to real jobs.
import type { Metadata } from 'next';
import { fetchLandingJobs, fetchCategoryCounts } from '@/components/home/deep-ocean/data';
import { Hero }               from '@/components/home/landing/Hero';
import { SourceStrip }        from '@/components/home/landing/SourceStrip';
import { CareerTools }        from '@/components/home/landing/CareerTools';
import { Categories, CATEGORY_SLUGS } from '@/components/home/landing/Categories';
import { FreshRoles }         from '@/components/home/landing/FreshRoles';
import { HowItWorks }         from '@/components/home/landing/HowItWorks';
import { KnowBeforeYouApply } from '@/components/home/landing/KnowBeforeYouApply';
import { PricingTeaser }      from '@/components/home/landing/PricingTeaser';
import { Faq }                from '@/components/home/landing/Faq';
import { CtaBand }            from '@/components/home/landing/CtaBand';

export const metadata: Metadata = {
  title: 'RiveTalent AI – Global Remote Jobs',
  description:
    'Browse remote jobs from employer boards and external feeds. Review each role’s listed location, source and application details.',
};

// Re-fetch hourly; the landing doesn't need minute-by-minute freshness.
export const revalidate = 3600;

export default async function HomePage() {
  // The hero photo is the LCP element; next/image `priority` on it emits the
  // high-priority preload, so no manual ReactDOM.preload is needed.
  const [jobs, categoryCounts] = await Promise.all([
    fetchLandingJobs(40),
    fetchCategoryCounts(CATEGORY_SLUGS),
  ]);
  // Sum of the headline categories: a floor on the live total, shown as "N+".
  const categoryTotal = Object.values(categoryCounts).reduce((a, b) => a + b, 0);

  return (
    <>
      <Hero latest={jobs[0]} jobs={jobs} totalRoles={categoryTotal} />
      <SourceStrip />
      <CareerTools />
      <Categories counts={categoryCounts} />
      <FreshRoles jobs={jobs} totalRoles={categoryTotal} />
      <HowItWorks />
      <KnowBeforeYouApply />
      <PricingTeaser />
      <Faq />
      <CtaBand />
    </>
  );
}
