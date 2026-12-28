// app/compare/[slug]/page.tsx — RemoteJobs44 vs <competitor>.
// Captures branded-search traffic ("remotejobs44 vs flexjobs") + provides
// genuinely useful comparison content.
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Check, Minus, ArrowRight, Scale } from 'lucide-react';
import { COMPETITORS, type Competitor } from '@/lib/seo-extra';
import { PLAN_PRICE, DAY_PASS_APPLICATIONS, FREE_TRIAL_APPLICATIONS, FREE_TRIAL_DAYS } from '@/lib/plan-display';
import { PLAN_AMOUNTS_KOBO } from '@/lib/paystack/plans';
import { Card, Container, IconBadge } from '@/components/ui/primitives';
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
  const title = `RemoteJobs44 vs ${c.name} — Honest Comparison 2026`;
  const description = `Comparing RemoteJobs44 and ${c.name} for remote job seekers in Africa. ${c.oneLiner} Pricing, listings, AI tools, and fit for African talent.`;
  const url = `${BASE}/compare/${c.slug}`;
  return {
    title, description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: 'website' },
    twitter: { card: 'summary', title, description },
  };
}

// Rough USD equivalent of the Pro price at the ~1500 NGN/USD reference rate
// the salary guide uses, so the figure follows the billing config.
const PRO_USD_APPROX = Math.max(1, Math.round(PLAN_AMOUNTS_KOBO.pro / 100 / 1500));

// AI CV review and interview prep limits, as enforced per user per day in
// app/api/ai/cv-review/route.ts and app/api/ai/interview-prep/route.ts.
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

const RJ44_ROWS: { feature: string; us: string; them: (c: Competitor) => string }[] = [
  { feature: 'Total listings', us: 'Aggregated from public job feeds and direct company ATS boards', them: () => CHECK_THEIR_SITE },
  { feature: 'Free tier', us: `Browse every listing free; ${FREE_TRIAL_APPLICATIONS} free applications in your first ${FREE_TRIAL_DAYS} days`, them: seekerPrice },
  { feature: 'Day Pass pricing', us: `${PLAN_PRICE.dayPass} for 24 hours, up to ${DAY_PASS_APPLICATIONS} applications, no auto-renew`, them: seekerPrice },
  { feature: 'Pro Monthly', us: `${PLAN_PRICE.pro} (~$${PRO_USD_APPROX} USD)`, them: seekerPrice },
  { feature: 'AI CV Review', us: `Every account: ${AI_FREE_PER_DAY} review a day free, ${AI_PAID_PER_DAY} a day on a Day Pass or Pro`, them: c => (competitorHas(c, 'No AI tools') ? 'Not offered' : CHECK_THEIR_SITE) },
  { feature: 'AI Interview Prep', us: `Every account: ${AI_FREE_PER_DAY} prep a day free, ${AI_PAID_PER_DAY} a day on a Day Pass or Pro`, them: c => (competitorHas(c, 'No AI tools') ? 'Not offered' : CHECK_THEIR_SITE) },
  { feature: 'Application tracker', us: 'Yes — your applications grouped by status (active, offers, closed)', them: c => (competitorHas(c, 'No application tracker') ? 'No' : CHECK_THEIR_SITE) },
  { feature: 'Local pricing', us: 'Naira pricing, paid through Paystack', them: c => (competitorHas(c, 'No African pricing') ? 'No African pricing' : CHECK_THEIR_SITE) },
  { feature: 'Refreshes', us: 'Automatically, several times a day', them: () => CHECK_THEIR_SITE },
];

export default async function ComparePage({ params }: { params: Promise<{ slug: string }> }) {
  const c = find((await params).slug);
  if (!c) notFound();

  const themValue = (row: typeof RJ44_ROWS[number]) => row.them(c);

  return (
    <>
      <MarketingHero
        size="md"
        back={{ href: '/compare', label: 'All comparisons' }}
        pill="Comparison"
        pillIcon={<Scale />}
        title={`RiveTalent AI vs ${c.name}`}
        lead={`${c.oneLiner} Below: side-by-side on the features that matter most for African remote job seekers.`}
        containerClassName="max-w-[1000px]"
      />

      <Container className="max-w-[1000px] space-y-6 pb-16 sm:pb-24">
        {/* Comparison table (tablet and up) */}
        <Card padding="none" className="hidden overflow-hidden sm:block">
          <table className="w-full text-sm">
            <caption className="sr-only">RiveTalent AI compared with {c.name}</caption>
            <thead>
              <tr className="border-b border-line">
                <th scope="col" className="w-[30%] bg-surface-2 px-6 py-4 text-left text-xs font-bold uppercase tracking-[0.12em] text-ink-4">Feature</th>
                <th scope="col" className="w-[37%] bg-primary-soft px-6 py-4 text-left">
                  <span className="inline-flex items-center gap-2 text-[13px] font-extrabold text-primary-soft-ink">
                    <LogoMark title="" className="h-3.5" />
                    RiveTalent AI
                  </span>
                </th>
                <th scope="col" className="bg-surface-2 px-6 py-4 text-left text-[13px] font-extrabold text-ink-2">{c.name}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {RJ44_ROWS.map(row => (
                <tr key={row.feature}>
                  <th scope="row" className="px-6 py-4 text-left font-bold text-ink">{row.feature}</th>
                  <td className="bg-primary-soft/40 px-6 py-4 font-medium text-ink">{row.us}</td>
                  <td className="px-6 py-4 text-ink-3">{themValue(row)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        {/* Comparison list (mobile) */}
        <ul className="space-y-3 sm:hidden" aria-label={`RiveTalent AI compared with ${c.name}`}>
          {RJ44_ROWS.map(row => (
            <li key={row.feature} className="rounded-lg border border-line bg-surface p-4 shadow-xs">
              <p className="text-[13px] font-bold text-ink">{row.feature}</p>
              <dl className="mt-3 grid gap-2 text-sm">
                <div className="flex gap-3 rounded-md bg-primary-soft/60 px-3 py-2">
                  <dt className="w-24 shrink-0 font-semibold text-primary-soft-ink">RiveTalent AI</dt>
                  <dd className="min-w-0 font-medium text-ink">{row.us}</dd>
                </div>
                <div className="flex gap-3 px-3 py-1">
                  <dt className="w-24 shrink-0 break-words font-semibold text-ink-3">{c.name}</dt>
                  <dd className="min-w-0 text-ink-3">{themValue(row)}</dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>

        {/* Pros / cons */}
        <div className="grid gap-5 md:grid-cols-2">
          <Card padding="lg">
            <h2 className="flex items-center gap-3 text-[17px] font-bold tracking-[-0.015em] text-ink">
              <IconBadge tone="success" size="sm"><Check /></IconBadge>
              {c.name} — strengths
            </h2>
            <ul className="mt-5 space-y-3">
              {c.pros.map((p, i) => (
                <li key={i} className="flex gap-3 text-[15px] leading-relaxed text-ink-2">
                  <Check className="mt-1 h-4 w-4 shrink-0 text-success" aria-hidden="true" />{p}
                </li>
              ))}
            </ul>
          </Card>
          <Card padding="lg">
            <h2 className="flex items-center gap-3 text-[17px] font-bold tracking-[-0.015em] text-ink">
              <IconBadge tone="primary" size="sm"><Check /></IconBadge>
              Where RiveTalent AI fits better
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-ink-3">Gaps in {c.name} for African job seekers:</p>
            <ul className="mt-4 space-y-3">
              {c.cons.map((co, i) => (
                <li key={i} className="flex gap-3 text-[15px] leading-relaxed text-ink-2">
                  <Minus className="mt-1 h-4 w-4 shrink-0 text-ink-4" aria-hidden="true" />{co}
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </Container>

      <MarketingCta
        title="Try RiveTalent AI free"
        description={`Browse remote jobs free. A ${PLAN_PRICE.dayPass} Day Pass unlocks apply links for 24 hours; the career tools come with every account.`}
        actions={
          <>
            <Link href="/jobs" className={buttonVariants({ variant: 'primary', size: 'xl' })}>
              Browse jobs <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link href="/register" className={buttonVariants({ variant: 'outline-light', size: 'xl' })}>
              Create free account
            </Link>
          </>
        }
      />
    </>
  );
}
