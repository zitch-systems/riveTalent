// app/compare/page.tsx — Hub for competitor comparisons.
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Scale } from 'lucide-react';
import { COMPETITORS } from '@/lib/seo-extra';
import { FREE_TRIAL_APPLICATIONS, FREE_TRIAL_DAYS } from '@/lib/plan-display';
import { LogoMark } from '@/components/brand/Logo';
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
        pill="Comparisons"
        pillIcon={<Scale />}
        title="RiveTalent AI vs other job boards"
        lead="Side-by-side comparisons of plans, career tools and fit for African remote workers. Where we can’t confirm a detail about another board, we point you to its site."
      />

      <MarketingSection className="pt-4 sm:pt-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {COMPETITORS.map(c => (
            <Link key={c.slug} href={`/compare/${c.slug}`}
              className="group flex flex-col rounded-lg border border-line bg-surface p-6 shadow-card transition-[box-shadow,transform,border-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary motion-reduce:hover:translate-y-0">
              <div className="flex items-center gap-2" aria-hidden="true">
                <span className="grid h-10 w-10 place-items-center rounded-[11px] bg-navy dark:bg-surface-3">
                  <LogoMark tone="dark" title="" className="h-[13px]" />
                </span>
                <span className="text-xs font-bold uppercase tracking-[0.14em] text-ink-4">vs</span>
                <span className="grid h-10 w-10 place-items-center rounded-[11px] bg-surface-2 text-base font-extrabold text-ink-2 ring-1 ring-inset ring-line">
                  {c.name[0]}
                </span>
              </div>
              <h2 className="mt-5 text-lg font-bold tracking-[-0.015em] text-ink transition-colors group-hover:text-primary-ink">
                vs {c.name}
              </h2>
              <p className="mb-5 mt-2 line-clamp-2 text-sm leading-relaxed text-ink-3">{c.oneLiner}</p>
              <span className="mt-auto inline-flex items-center gap-1 text-[13px] font-semibold text-primary-ink">
                See comparison <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
      </MarketingSection>

      <MarketingCta
        title="See the difference for yourself"
        description={`Create a free account to save roles, use the career tools and make ${FREE_TRIAL_APPLICATIONS} free applications in your first ${FREE_TRIAL_DAYS} days.`}
      />
    </>
  );
}
