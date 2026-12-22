import Link from 'next/link';
import type { Metadata } from 'next';
import ReactDOM from 'react-dom';
import { fetchLandingJobs } from '@/components/home/deep-ocean/data';
import { Hero } from '@/components/home/deep-ocean/Hero';
import { Categories } from '@/components/home/deep-ocean/Categories';
import { Featured } from '@/components/home/deep-ocean/Featured';
import { HowItWorks } from '@/components/home/deep-ocean/HowItWorks';
import { Pricing } from '@/components/home/deep-ocean/Pricing';
import { Faq } from '@/components/home/deep-ocean/Faq';
import { CtaBand } from '@/components/home/deep-ocean/CtaBand';
import './discover.css';

export const metadata: Metadata = {
  title: 'Find Remote Jobs by Role and Location | RemoteJobs44',
  description: 'Browse remote jobs by skill and location. Check hiring restrictions, compare published salaries and save roles for later.',
  alternates: { canonical: '/' },
};

export const revalidate = 300;

export default async function HomePage() {
  ReactDOM.preload('/redesign/hero-videocall-sm.avif', { as: 'image', fetchPriority: 'high', type: 'image/avif' });
  const jobs = await fetchLandingJobs(6);
  return (
    <div className="deep-ocean discover">
      <Hero />
      {jobs === null && (
        <div className="board-notice" role="status">
          <div className="wrap">
            <strong>Live listings are temporarily unavailable.</strong>{' '}
            <Link href="/jobs" prefetch={false}>Retry job search</Link> or <Link href="/resources">explore career guides</Link>.
          </div>
        </div>
      )}
      <Categories />
      {jobs && <Featured jobs={jobs} />}
      <HowItWorks />
      <Pricing />
      <Faq />
      <CtaBand />
    </div>
  );
}
