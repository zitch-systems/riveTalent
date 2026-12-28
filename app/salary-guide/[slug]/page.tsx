// app/salary-guide/[slug]/page.tsx — Per-role salary benchmark page.
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SALARY_ROLES } from '@/lib/seo-extra';
import { PLAN_PRICE } from '@/lib/plan-display';
import { Container } from '@/components/ui/primitives';
import { buttonVariants } from '@/components/ui/Button';
import { MarketingHero } from '@/components/marketing/MarketingHero';
import { MarketingCta } from '@/components/marketing/MarketingCta';
import { RangeBar } from '@/components/marketing/RangeBar';
import { cn } from '@/lib/utils';

const BASE = 'https://www.rivetalent.com';

export const dynamic = 'force-static';

export function generateStaticParams() {
  return SALARY_ROLES.map(r => ({ slug: r.slug }));
}

function find(slug: string) {
  return SALARY_ROLES.find(r => r.slug === slug.toLowerCase());
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const r = find((await params).slug);
  if (!r) return {};
  const lo = r.bands[0].usdLow;
  const hi = r.bands[r.bands.length-1].usdHigh;
  const title = `Remote ${r.role} Salary 2026 — $${(lo/1000).toFixed(0)}k to $${(hi/1000).toFixed(0)}k USD`;
  const description = `${r.role} salary benchmarks for fully-remote roles in 2026. ${r.blurb} USD and Naira (₦) ranges by experience level on RiveTalent AI.`;
  const url = `${BASE}/salary-guide/${r.slug}`;
  return {
    title, description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: 'website' },
    twitter: { card: 'summary', title, description },
  };
}

const fmtUSD = (n: number) => `$${(n/1000).toFixed(0)}k`;
const fmtNGN = (n: number) => `₦${(n/1000000).toFixed(0)}M`;

export default async function SalaryRolePage({ params }: { params: Promise<{ slug: string }> }) {
  const r = find((await params).slug);
  if (!r) notFound();

  // JSON-LD for Google rich result
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Occupation',
    name: r.role,
    description: r.blurb,
    estimatedSalary: r.bands.map(b => ({
      '@type': 'MonetaryAmountDistribution',
      name: `${r.role} — ${b.level}`,
      currency: 'USD',
      duration: 'P1Y',
      minValue: b.usdLow,
      maxValue: b.usdHigh,
    })),
    occupationLocation: { '@type': 'Country', name: 'Worldwide' },
    skills: r.skills.join(', '),
  };

  // Scale for the range bars: every band is drawn against the role's top USD figure.
  const scaleMax = Math.max(...r.bands.map(b => b.usdHigh));
  // The bracketed part of a role name ("iOS/Android") narrows the search to almost nothing.
  const jobsHref = `/jobs?q=${encodeURIComponent(r.role.replace(/\s*\(.*\)/, ''))}`;

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />

      <MarketingHero
        narrow
        size="md"
        back={{ href: '/salary-guide', label: 'Back to salary guide' }}
        title={`Remote ${r.role} salary`}
        lead={r.blurb}
      >
        <dl className="mt-7 grid border-y border-line sm:grid-cols-2">
          <div className="py-5">
            <dt className="text-sm text-ink-3">US dollars a year, all levels</dt>
            <dd className="tabular mt-1 text-[30px] font-extrabold leading-tight tracking-[-0.035em] text-ink">{fmtUSD(r.bands[0].usdLow)} – {fmtUSD(r.bands[r.bands.length-1].usdHigh)}</dd>
          </div>
          <div className="border-t border-line py-5 sm:border-l sm:border-t-0 sm:pl-8">
            <dt className="text-sm text-ink-3">Naira a year, all levels</dt>
            <dd className="tabular mt-1 text-[30px] font-extrabold leading-tight tracking-[-0.035em] text-ink">{fmtNGN(r.bands[0].nairaLow)} – {fmtNGN(r.bands[r.bands.length-1].nairaHigh)}</dd>
          </div>
        </dl>
      </MarketingHero>

      <Container size="narrow" className="space-y-11 pb-14 sm:space-y-14 sm:pb-20">
        <section aria-labelledby="bands-title">
          <h2 id="bands-title" className="text-xl font-extrabold tracking-[-0.025em] text-ink sm:text-2xl">Salary bands by level</h2>
          <table className="mt-3 w-full text-base">
            <thead>
              <tr className="border-b border-line-strong text-sm text-ink-3">
                <th scope="col" className="w-[30%] py-2.5 pr-3 text-left font-medium">Level</th>
                <th scope="col" className="py-2.5 pr-3 text-left font-medium"><span className="sm:hidden">USD and NGN a year</span><span className="hidden sm:inline">USD a year</span></th>
                <th scope="col" className="hidden py-2.5 text-right font-medium sm:table-cell">NGN a year</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {r.bands.map(b => (
                <tr key={b.level}>
                  <th scope="row" className="py-4 pr-3 text-left align-top font-bold text-ink">{b.level}</th>
                  <td className="py-4 pr-3 align-top sm:pr-8">
                    <span className="tabular flex flex-wrap items-baseline justify-between gap-x-3">
                      <span className="font-semibold text-ink">{fmtUSD(b.usdLow)} – {fmtUSD(b.usdHigh)}</span>
                      <span className="text-sm text-ink-3 sm:hidden">{fmtNGN(b.nairaLow)} – {fmtNGN(b.nairaHigh)}</span>
                    </span>
                    <RangeBar low={b.usdLow} high={b.usdHigh} max={scaleMax} className="mt-2.5" />
                  </td>
                  <td className="tabular hidden py-4 text-right align-top font-semibold text-ink-2 sm:table-cell">{fmtNGN(b.nairaLow)} – {fmtNGN(b.nairaHigh)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section aria-labelledby="skills-title">
          <h2 id="skills-title" className="text-xl font-extrabold tracking-[-0.025em] text-ink sm:text-2xl">Skills employers actually pay for</h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {r.skills.map(s => (
              <li key={s} className="rounded-full border border-line-strong px-3.5 py-1.5 text-sm font-semibold text-ink-2">{s}</li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="ranges-title" className="border-t border-line pt-8">
          <h2 id="ranges-title" className="text-md font-bold tracking-[-0.015em] text-ink">About these ranges</h2>
          <p className="mt-2 text-base leading-relaxed text-ink-3">
            These are indicative ranges for fully-remote roles, not live data from listings. Pay varies with the employer, where they hire and the type of contract, so always check the pay published on each listing. NGN figures convert the USD bands at a reference rate of ₦1,500 to $1. Senior bands assume 5+ years’ experience and fully-remote contracts with US, UK or EU companies.
          </p>
        </section>
      </Container>

      <MarketingCta
        scene="lagos"
        title={`See live ${r.role} listings`}
        description={`Remote jobs on RiveTalent AI — filter by role, level, and country. Day Pass from ${PLAN_PRICE.dayPass}.`}
        actions={
          <>
            <Link href={jobsHref} className={cn(buttonVariants({ size: 'lg' }), 'h-auto min-h-[48px] whitespace-normal py-3 text-center')}>Browse {r.role} jobs</Link>
            <Link href="/salary-guide" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>All salary benchmarks</Link>
          </>
        }
      />
    </>
  );
}
