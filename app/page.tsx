// app/page.tsx — RiveTalent AI landing, wired to real jobs.
import type { Metadata } from 'next';
import { fetchBareRemoteJobs, fetchLandingJobs, fetchRemoteTotal, fetchCategoryCounts } from '@/components/home/deep-ocean/data';
import { Hero }               from '@/components/home/landing/Hero';
import { CareerTools }        from '@/components/home/landing/CareerTools';
import { Categories, CATEGORY_SLUGS } from '@/components/home/landing/Categories';
import { FreshRoles }         from '@/components/home/landing/FreshRoles';
import { Countries }          from '@/components/home/landing/Countries';
import { KnowBeforeYouApply } from '@/components/home/landing/KnowBeforeYouApply';
import { PricingTeaser }      from '@/components/home/landing/PricingTeaser';
import { Faq }                from '@/components/home/landing/Faq';
import { CtaBand }            from '@/components/home/landing/CtaBand';
import { pickRoles } from '@/components/home/landing/fresh-roles';
import { pickRemotePair } from '@/components/home/landing/remote-pair';
import { renderTime } from '@/lib/render-time';

export const metadata: Metadata = {
  title: 'RiveTalent AI – Global Remote Jobs',
  description:
    'Browse remote jobs from employer boards and external feeds. Review each role’s listed location, source and application details.',
};

// Re-fetch hourly; the landing doesn't need minute-by-minute freshness.
export const revalidate = 3600;

export default async function HomePage() {
  const [jobs, bareJobs, remoteTotal, categoryCounts] = await Promise.all([
    fetchLandingJobs(),
    fetchBareRemoteJobs(),
    fetchRemoteTotal(),
    fetchCategoryCounts(CATEGORY_SLUGS),
  ]);
  const pair = pickRemotePair(jobs, bareJobs, pickRoles(jobs).map(role => role.job.id));
  // The hero compares time zones and the photos follow local daylight. The
  // server's moment keeps the first client render identical, then the browser
  // clock takes over.
  const renderedAt = renderTime();

  return (
    <>
      <Hero remoteTotal={remoteTotal} renderedAt={renderedAt} />
      <FreshRoles jobs={jobs} remoteTotal={remoteTotal} renderedAt={renderedAt} />
      <Categories counts={categoryCounts} />
      <KnowBeforeYouApply pair={pair} />
      <Countries renderedAt={renderedAt} />
      <CareerTools />
      <PricingTeaser />
      <Faq />
      <CtaBand />
    </>
  );
}
