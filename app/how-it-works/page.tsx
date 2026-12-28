// app/how-it-works/page.tsx — Explains the platform end-to-end.
import type { Metadata } from 'next';
import Link from 'next/link';
import officeWalk from '@/public/images/scenes/office-walk.jpg';
import { PLAN_PRICE, DAY_PASS_APPLICATIONS, FREE_TRIAL_APPLICATIONS, FREE_TRIAL_DAYS } from '@/lib/plan-display';
import { AIBadge } from '@/components/ui/primitives';
import { buttonVariants } from '@/components/ui/Button';
import { MarketingHero } from '@/components/marketing/MarketingHero';
import { MarketingSection } from '@/components/marketing/MarketingSection';
import { MarketingCta } from '@/components/marketing/MarketingCta';

const BASE = 'https://www.rivetalent.com';

export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: { absolute: 'How RiveTalent AI Works — From Browsing to Landing a Remote Job' },
  description: 'Step-by-step: how to use RiveTalent AI to find, apply to, and land a remote job from Africa. Free browsing, ₦500 Day Pass, Pro plans with AI tools.',
  alternates: { canonical: `${BASE}/how-it-works` },
};

// `ai` marks the two steps that call an AI model (CV review and interview
// prep); nothing else on this page is labelled AI.
const STEPS = [
  { n: 1, title: 'Browse for free', body: 'Search remote jobs from public job feeds and direct company ATS boards, refreshed automatically several times a day. No signup required to browse.' },
  { n: 2, title: 'Filter aggressively', body: 'Filter by category, level, country, region, timezone, salary and posting date. Save roles to revisit, or turn a search into a job alert on Pro.' },
  { n: 3, title: 'Unlock apply links', body: `A free account includes ${FREE_TRIAL_APPLICATIONS} applications in your first ${FREE_TRIAL_DAYS} days. After that, a ${PLAN_PRICE.dayPass} Day Pass gives 24 hours of apply links with up to ${DAY_PASS_APPLICATIONS} applications, or go Pro for unlimited applications, company names and job alerts.` },
  { n: 4, title: 'AI CV review', ai: true, body: 'Paste your CV, get a 0–100 score with strengths, gaps, missing ATS keywords and rewrite tips. Free accounts get 1 review a day; Day Pass and Pro get 20.' },
  { n: 5, title: 'AI interview prep', ai: true, body: 'Type a role and level, get behavioural, technical and remote-specific questions with answer outlines. Free accounts get 1 prep a day; Day Pass and Pro get 20.' },
  { n: 6, title: 'Track applications', body: 'Every application you make here is saved to your tracker, grouped into active, offers and closed, so you can see where each one stands.' },
];

export default function HowItWorks() {
  return (
    <>
      <MarketingHero
        title="From browsing to landing a remote job"
        lead="Browsing is free, prices are in Naira, and the career tools come with every account."
        image={officeWalk}
        imageClassName="object-[26%_center] lg:object-[50%_45%]"
        actions={
          <>
            <Link href="/jobs" className={buttonVariants({ size: 'lg' })}>Browse jobs</Link>
            <Link href="/pricing" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>See pricing</Link>
          </>
        }
      />

      <MarketingSection aria-labelledby="steps-title" className="pt-12 sm:pt-20">
        <div className="lg:grid lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-20">
          <h2 id="steps-title" className="max-w-[14ch] text-balance text-display-2 font-extrabold text-ink lg:sticky lg:top-28 lg:self-start">
            Six steps, first search to follow-up
          </h2>
          <ol className="mt-4 divide-y divide-line sm:mt-8 lg:-mt-8">
            {STEPS.map(({ n, title, body, ai }) => (
              <li key={n} className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-3 py-6 sm:grid-cols-[4rem_minmax(0,1fr)] sm:gap-x-6 sm:py-8">
                <span aria-hidden="true" className="tabular text-[34px] font-extrabold leading-[0.95] tracking-[-0.04em] text-primary sm:text-[50px] sm:leading-[0.85] dark:text-primary-ink">{n}</span>
                <div>
                  <h3 className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-lg font-bold leading-snug tracking-[-0.015em] text-ink">
                    <span><span className="sr-only">Step {n}: </span>{title}</span>
                    {ai && <AIBadge size="sm" />}
                  </h3>
                  <p className="mt-2 max-w-[58ch] text-base leading-relaxed text-ink-3">{body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </MarketingSection>

      <MarketingCta
        title="Ready to start?"
        description={`Browse free, then unlock with a ${PLAN_PRICE.dayPass} Day Pass when you find roles worth applying to.`}
        actions={
          <>
            <Link href="/jobs" className={buttonVariants({ size: 'lg' })}>Browse jobs</Link>
            <Link href="/pricing" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>See pricing</Link>
          </>
        }
      />
    </>
  );
}
