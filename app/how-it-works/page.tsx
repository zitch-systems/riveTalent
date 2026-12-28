// app/how-it-works/page.tsx — Explains the platform end-to-end.
import type { Metadata } from 'next';
import Link from 'next/link';
import { Search, Filter, Send, FileText, Brain, CreditCard, ArrowRight, Route } from 'lucide-react';
import onTheGoImg from '@/public/images/on-the-go.jpg';
import { PLAN_PRICE, DAY_PASS_APPLICATIONS, FREE_TRIAL_APPLICATIONS, FREE_TRIAL_DAYS } from '@/lib/plan-display';
import { AIBadge, SectionHeading } from '@/components/ui/primitives';
import { buttonVariants } from '@/components/ui/Button';
import { MarketingHero } from '@/components/marketing/MarketingHero';
import { MarketingSection } from '@/components/marketing/MarketingSection';
import { MarketingCta } from '@/components/marketing/MarketingCta';

const BASE = 'https://www.rivetalent.com';

export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: 'How RiveTalent AI Works — From Browsing to Landing a Remote Job',
  description: 'Step-by-step: how to use RiveTalent AI to find, apply to, and land a remote job from Africa. Free browsing, ₦500 Day Pass, Pro plans with AI tools.',
  alternates: { canonical: `${BASE}/how-it-works` },
};

// `ai` marks the two steps that call an AI model (CV review and interview
// prep); nothing else on this page is labelled AI.
const STEPS = [
  { n: 1, icon: Search,     title: 'Browse for free', body: 'Search remote jobs from public job feeds and direct company ATS boards, refreshed automatically several times a day. No signup required to browse.' },
  { n: 2, icon: Filter,     title: 'Filter aggressively', body: 'Filter by category, level, country, region, timezone, salary and posting date. Save roles to revisit, or turn a search into a job alert on Pro.' },
  { n: 3, icon: CreditCard, title: 'Unlock apply links', body: `A free account includes ${FREE_TRIAL_APPLICATIONS} applications in your first ${FREE_TRIAL_DAYS} days. After that, a ${PLAN_PRICE.dayPass} Day Pass gives 24 hours of apply links with up to ${DAY_PASS_APPLICATIONS} applications, or go Pro for unlimited applications, company names and job alerts.` },
  { n: 4, icon: Brain,      title: 'AI CV review', ai: true, body: 'Paste your CV, get a 0–100 score with strengths, gaps, missing ATS keywords and rewrite tips. Free accounts get 1 review a day; Day Pass and Pro get 20.' },
  { n: 5, icon: FileText,   title: 'AI interview prep', ai: true, body: 'Type a role and level, get behavioural, technical and remote-specific questions with answer outlines. Free accounts get 1 prep a day; Day Pass and Pro get 20.' },
  { n: 6, icon: Send,       title: 'Track applications', body: 'Every application you make here is saved to your tracker, grouped into active, offers and closed, so you can see where each one stands.' },
];

export default function HowItWorks() {
  return (
    <>
      <MarketingHero
        pill="How it works"
        pillIcon={<Route />}
        title="From browsing to landing a remote job"
        lead={<>RiveTalent AI takes you from &ldquo;where do I even start&rdquo; to &ldquo;I got the offer&rdquo; — with honest Naira pricing and career tools that come with every account.</>}
        image={onTheGoImg}
        imageClassName="object-[60%_center]"
        actions={
          <>
            <Link href="/jobs" className={buttonVariants({ variant: 'primary', size: 'lg' })}>
              Browse jobs <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link href="/pricing" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
              See pricing
            </Link>
          </>
        }
      />

      <MarketingSection tone="surface">
        <SectionHeading
          align="center"
          eyebrow="Six steps"
          title="Everything from first search to final interview"
        />
        <ol className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {STEPS.map(({ n, icon: Icon, title, body, ai }) => (
            <li key={n} className="relative flex flex-col rounded-lg border border-line bg-canvas p-6 sm:p-7 dark:bg-night-850">
              <div className="flex items-start justify-between gap-3">
                <span className="relative grid h-14 w-14 place-items-center rounded-[16px] bg-navy text-white shadow-raised dark:bg-brand-600">
                  <Icon className="h-6 w-6" strokeWidth={1.9} aria-hidden="true" />
                  <span className="absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full bg-primary text-xs font-bold text-white ring-4 ring-canvas dark:bg-accent dark:text-navy dark:ring-night-850" aria-hidden="true">
                    {n}
                  </span>
                </span>
                {ai && <AIBadge size="sm" className="mt-1" />}
              </div>
              <h3 className="mt-6 text-lg font-bold tracking-[-0.015em] text-ink">
                <span className="sr-only">Step {n}: </span>{title}
              </h3>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-3">{body}</p>
            </li>
          ))}
        </ol>
      </MarketingSection>

      <MarketingCta
        className="pt-16 sm:pt-24"
        title="Ready to start?"
        description={`Browse free, then unlock with a ${PLAN_PRICE.dayPass} Day Pass when you find roles worth applying to.`}
        actions={
          <>
            <Link href="/jobs" className={buttonVariants({ variant: 'primary', size: 'xl' })}>
              Browse jobs <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link href="/pricing" className={buttonVariants({ variant: 'outline-light', size: 'xl' })}>
              See pricing
            </Link>
          </>
        }
      />
    </>
  );
}
