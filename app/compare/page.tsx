// app/compare/page.tsx — Hub for competitor comparisons.
import type { Metadata } from 'next';
import Link from 'next/link';
import glassTowers from '@/public/images/scenes/glass-towers.jpg';
import { COMPETITORS } from '@/lib/seo-extra';
import { FREE_TRIAL_APPLICATIONS, FREE_TRIAL_DAYS } from '@/lib/plan-display';
import { MarketingHero } from '@/components/marketing/MarketingHero';
import { MarketingSection } from '@/components/marketing/MarketingSection';
import { MarketingCta } from '@/components/marketing/MarketingCta';

const BASE = 'https://www.rivetalent.com';

export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: 'RiveTalent AI vs Other Remote Job Boards — Honest Comparisons',
  description: 'Side-by-side comparisons of RiveTalent AI with Remote.co, FlexJobs, WeWorkRemotely, RemoteOK, and Indeed. Pricing, AI tools, and fit for African talent.',
  alternates: { canonical: `${BASE}/compare` },
};

export default function CompareHub() {
  return (
    <>
      <MarketingHero
        title="RiveTalent AI vs other job boards"
        lead="Side-by-side comparisons of plans, career tools and fit for African remote workers. Where we can’t confirm a detail about another board, we point you to its site."
        image={glassTowers}
        imageClassName="object-[50%_35%]"
      />

      <MarketingSection className="pt-6 sm:pt-10">
        <ul className="grid sm:grid-cols-2 sm:gap-x-12">
          {COMPETITORS.map(c => (
            <li key={c.slug} className="border-t border-line first:border-t-0 sm:first:border-t">
              <Link href={`/compare/${c.slug}`} className="group block rounded-sm py-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:py-7">
                <h2 className="text-xl font-extrabold tracking-[-0.025em] text-ink transition-colors group-hover:text-primary-ink">
                  <span className="sr-only">RiveTalent AI </span>vs {c.name}
                </h2>
                <p className="mt-1.5 max-w-[52ch] text-pretty text-base leading-relaxed text-ink-3">{c.oneLiner}</p>
              </Link>
            </li>
          ))}
        </ul>
      </MarketingSection>

      <MarketingCta
        title="See the difference for yourself"
        description={`Create a free account to save roles, use the career tools and make ${FREE_TRIAL_APPLICATIONS} free applications in your first ${FREE_TRIAL_DAYS} days.`}
      />
    </>
  );
}
