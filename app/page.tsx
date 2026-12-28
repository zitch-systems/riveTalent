// app/page.tsx — RiveTalent AI landing, wired to real jobs.
import type { Metadata } from 'next';
import { fetchLandingJobs, fetchCategoryCounts } from '@/components/home/deep-ocean/data';
import { Hero }               from '@/components/home/landing/Hero';
import { CareerTools }        from '@/components/home/landing/CareerTools';
import { Categories, CATEGORY_SLUGS } from '@/components/home/landing/Categories';
import { FreshRoles }         from '@/components/home/landing/FreshRoles';
import { Countries }          from '@/components/home/landing/Countries';
import { KnowBeforeYouApply } from '@/components/home/landing/KnowBeforeYouApply';
import { PricingTeaser }      from '@/components/home/landing/PricingTeaser';
import { Faq }                from '@/components/home/landing/Faq';
import { CtaBand }            from '@/components/home/landing/CtaBand';
import { renderTime } from '@/lib/render-time';

export const metadata: Metadata = {
  title: 'RiveTalent AI – Global Remote Jobs',
  description:
    'Browse remote jobs from employer boards and external feeds. Review each role’s listed location, source and application details.',
};

// Re-fetch hourly; the landing doesn't need minute-by-minute freshness.
export const revalidate = 3600;

export default async function HomePage() {
  const [jobs, categoryCounts] = await Promise.all([
    fetchLandingJobs(40),
    fetchCategoryCounts(CATEGORY_SLUGS),
  ]);
  // The hero compares time zones and the photos follow local daylight. The
  // server's moment keeps the first client render identical, then the browser
  // clock takes over.
  const renderedAt = renderTime();
  // Sum of the headline categories: a floor on the live total, shown as "N+".
  const categoryTotal = Object.values(categoryCounts).reduce((a, b) => a + b, 0);

  return (
    <>
      <Hero totalRoles={categoryTotal} renderedAt={renderedAt} />
      <FreshRoles jobs={jobs} totalRoles={categoryTotal} />
      <Categories counts={categoryCounts} />
      <KnowBeforeYouApply />
      <Countries renderedAt={renderedAt} />
      <CareerTools />
      <PricingTeaser />
      <Faq />
      <CtaBand />
    </>
  );
}
