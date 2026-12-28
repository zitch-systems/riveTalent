// app/compare/[slug]/page.tsx — RiveTalent AI vs <competitor>.
// Captures branded-search traffic ("rivetalent vs flexjobs") + provides
// genuinely useful comparison content.
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Check, Minus } from 'lucide-react';
import { COMPETITORS, type Competitor } from '@/lib/seo-extra';
import { PLAN_PRICE, DAY_PASS_APPLICATIONS, FREE_TRIAL_APPLICATIONS, FREE_TRIAL_DAYS } from '@/lib/plan-display';
import { PLAN_AMOUNTS_KOBO } from '@/lib/paystack/plans';
import { Container } from '@/components/ui/primitives';
import { buttonVariants } from '@/components/ui/Button';
import { LogoMark } from '@/components/brand/Logo';
import { MarketingHero } from '@/components/marketing/MarketingHero';
import { MarketingCta } from '@/components/marketing/MarketingCta';

const BASE = 'https://www.rivetalent.com';

export const dynamic = 'force-static';

export function generateStaticParams() {
  return COMPETITORS.map(c => ({ slug: c.slug }));
}

function find(slug: string) {
  return COMPETITORS.find(c => c.slug === slug.toLowerCase());
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const c = find((await params).slug);
  if (!c) return {};
  const title = `RiveTalent AI vs ${c.name} — 2026 comparison`;
  const description = `Comparing RiveTalent AI and ${c.name} for remote job seekers in Africa. ${c.oneLiner} Pricing, listings, AI tools, and fit for African talent.`;
  const url = `${BASE}/compare/${c.slug}`;
  return {
    // Absolute: the root template would add the brand a second time.
    title: { absolute: title }, description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: 'website' },
    twitter: { card: 'summary', title, description },
  };
}

// Rough USD equivalent of the Pro price at the ~1500 NGN/USD reference rate
// the salary guide uses, so the figure follows the billing config.
const PRO_USD_APPROX = Math.max(1, Math.round(PLAN_AMOUNTS_KOBO.pro / 100 / 1500));

// AI limits, as enforced per user per day in the app/api/ai routes.
const AI_FREE_PER_DAY = 1;
const AI_PAID_PER_DAY = 20;

// The competitor column only states what lib/seo-extra.ts records about that
// competitor (its `pros` and `cons`). Where we hold no data, it sends the
// reader to their site rather than guessing — we don't publish other boards'
// listing counts or prices.
function competitorHas(c: Competitor, con: string) {
  return c.cons.some(x => x.toLowerCase() === con.toLowerCase());
}

// Recorded as free for job seekers ("Free for seekers", "Free to apply"), so
// there is no seeker plan to price against ours.
function freeForSeekers(c: Competitor) {
  return c.pros.some(p => /^free (for seekers|to apply)$/i.test(p));
}

const CHECK_THEIR_SITE = 'Check their site';
const seekerPrice = (c: Competitor) => (freeForSeekers(c) ? 'Free for job seekers' : CHECK_THEIR_SITE);

const ROWS: { feature: string; us: string; them: (c: Competitor) => string }[] = [
  { feature: 'Total listings', us: 'Aggregated from public job feeds and direct company ATS boards', them: () => CHECK_THEIR_SITE },
  { feature: 'Free tier', us: `Browse every listing free; ${FREE_TRIAL_APPLICATIONS} free applications in your first ${FREE_TRIAL_DAYS} days`, them: seekerPrice },
  { feature: 'Day Pass pricing', us: `${PLAN_PRICE.dayPass} for 24 hours, up to ${DAY_PASS_APPLICATIONS} applications, no auto-renew`, them: seekerPrice },
  { feature: 'Pro Monthly', us: `${PLAN_PRICE.pro} (~$${PRO_USD_APPROX} USD)`, them: seekerPrice },
  { feature: 'Rive AI job match, CV builder, cover letters and mock interview', us: `Every account: each ${AI_FREE_PER_DAY} a day free, ${AI_PAID_PER_DAY} a day on a Day Pass or Pro`, them: c => (competitorHas(c, 'No AI tools') ? 'Not offered' : CHECK_THEIR_SITE) },
  { feature: 'AI CV Review', us: `Every account: ${AI_FREE_PER_DAY} review a day free, ${AI_PAID_PER_DAY} a day on a Day Pass or Pro`, them: c => (competitorHas(c, 'No AI tools') ? 'Not offered' : CHECK_THEIR_SITE) },
  { feature: 'AI Interview Prep', us: `Every account: ${AI_FREE_PER_DAY} prep a day free, ${AI_PAID_PER_DAY} a day on a Day Pass or Pro`, them: c => (competitorHas(c, 'No AI tools') ? 'Not offered' : CHECK_THEIR_SITE) },
  { feature: 'Application tracker', us: 'Yes — your applications grouped by status (active, offers, closed)', them: c => (competitorHas(c, 'No application tracker') ? 'No' : CHECK_THEIR_SITE) },
  { feature: 'Local pricing', us: 'Naira pricing, paid through Paystack', them: c => (competitorHas(c, 'No African pricing') ? 'No African pricing' : CHECK_THEIR_SITE) },
  { feature: 'Refreshes', us: 'Company hiring boards in turns every 15 minutes, job feeds once a day', them: () => CHECK_THEIR_SITE },
];

export default async function ComparePage({ params }: { params: Promise<{ slug: string }> }) {
  const c = find((await params).slug);
  if (!c) notFound();

  const themValue = (row: typeof ROWS[number]) => row.them(c);

  return (
    <>
      <MarketingHero
        size="md"
        back={{ href: '/compare', label: 'All comparisons' }}
        title={`RiveTalent AI vs ${c.name}`}
        lead={`${c.oneLiner} Below: side-by-side on the features that matter most for African remote job seekers.`}
        containerClassName="max-w-[1000px]"
      />

      <Container className="max-w-[1000px] space-y-11 pb-14 sm:space-y-16 sm:pb-20">
        {/* Comparison table (tablet and up) */}
        <table className="hidden w-full text-base sm:table">
          <caption className="sr-only">RiveTalent AI compared with {c.name}</caption>
          <thead>
            <tr>
              <th scope="col" className="w-[24%] border-b border-line-strong py-4 pr-6 text-left text-sm font-medium text-ink-3">Feature</th>
              <th scope="col" className="w-[44%] rounded-t-lg border-b border-line-strong bg-primary-soft px-6 py-4 text-left">
                <span className="inline-flex items-center gap-2 text-md font-bold tracking-[-0.015em] text-ink">
                  <LogoMark title="" className="h-3.5" />
                  RiveTalent AI
                </span>
              </th>
              <th scope="col" className="border-b border-line-strong py-4 pl-6 text-left text-md font-bold tracking-[-0.015em] text-ink">{c.name}</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map(row => (
              <tr key={row.feature} className="group">
                <th scope="row" className="border-b border-line py-4 pr-6 text-left align-top font-semibold text-ink group-last:border-b-0">{row.feature}</th>
                <td className="border-b border-line bg-primary-soft px-6 py-4 align-top text-ink group-last:rounded-b-lg group-last:border-b-0">{row.us}</td>
                <td className="border-b border-line py-4 pl-6 align-top text-ink-3 group-last:border-b-0">{themValue(row)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Comparison list (phones) */}
        <ul className="divide-y divide-line border-y border-line sm:hidden" aria-label={`RiveTalent AI compared with ${c.name}`}>
          {ROWS.map(row => (
            <li key={row.feature} className="py-4">
              <p className="text-md font-bold tracking-[-0.015em] text-ink">{row.feature}</p>
              <dl className="mt-1.5 grid grid-cols-[104px_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-base leading-snug">
                <dt className="font-semibold text-primary-ink">RiveTalent AI</dt>
                <dd className="text-ink">{row.us}</dd>
                <dt className="break-words text-ink-3">{c.name}</dt>
                <dd className="text-ink-3">{themValue(row)}</dd>
              </dl>
            </li>
          ))}
        </ul>

        {/* Pros / cons */}
        <div className="grid gap-10 md:grid-cols-2 md:gap-16">
          <section aria-labelledby="strengths-title">
            <h2 id="strengths-title" className="text-xl font-extrabold tracking-[-0.025em] text-ink sm:text-2xl">Where {c.name} is strong</h2>
            <ul className="mt-4 space-y-3">
              {c.pros.map((p, i) => (
                <li key={i} className="flex gap-3 text-base leading-relaxed text-ink-2">
                  <Check className="mt-1 h-4 w-4 shrink-0 text-success" aria-hidden="true" />{p}
                </li>
              ))}
            </ul>
          </section>
          <section aria-labelledby="fit-title">
            <h2 id="fit-title" className="text-xl font-extrabold tracking-[-0.025em] text-ink sm:text-2xl">Where RiveTalent AI fits better</h2>
            <p className="mt-2 text-base text-ink-3">Gaps in {c.name} for African job seekers:</p>
            <ul className="mt-3 space-y-3">
              {c.cons.map((co, i) => (
                <li key={i} className="flex gap-3 text-base leading-relaxed text-ink-2">
                  <Minus className="mt-1 h-4 w-4 shrink-0 text-ink-4" aria-hidden="true" />{co}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </Container>

      <MarketingCta
        title="Try RiveTalent AI free"
        description={`Browse remote jobs free. A ${PLAN_PRICE.dayPass} Day Pass unlocks apply links for 24 hours; the career tools come with every account.`}
        actions={
          <>
            <Link href="/jobs" className={buttonVariants({ size: 'lg' })}>Browse jobs</Link>
            <Link href="/register" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>Create free account</Link>
          </>
        }
      />
    </>
  );
}
