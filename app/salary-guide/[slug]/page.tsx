// app/salary-guide/[slug]/page.tsx — Per-role salary benchmark page.
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, Banknote, TrendingUp, Info } from 'lucide-react';
import { SALARY_ROLES } from '@/lib/seo-extra';
import { PLAN_PRICE } from '@/lib/plan-display';
import { Badge, Card, Container, IconBadge } from '@/components/ui/primitives';
import { buttonVariants } from '@/components/ui/Button';
import { MarketingHero } from '@/components/marketing/MarketingHero';
import { MarketingCta } from '@/components/marketing/MarketingCta';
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
  const description = `${r.role} salary benchmarks for fully-remote roles in 2026. ${r.blurb} USD and Naira (₦) ranges by experience level on RemoteJobs44.`;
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
  const jobsHref = `/jobs?q=${encodeURIComponent(r.role)}`;

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />

      <MarketingHero
        narrow
        size="md"
        back={{ href: '/salary-guide', label: 'Back to salary guide' }}
        pill="2026 salary benchmark"
        pillIcon={<TrendingUp />}
        title={`Remote ${r.role} salary`}
        lead={r.blurb}
      >
        <dl className="mt-8 grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-line bg-surface/90 p-4 shadow-xs backdrop-blur">
            <dt className="text-xs font-semibold text-ink-4">USD / year, all levels</dt>
            <dd className="mt-1 text-2xl font-extrabold tracking-[-0.02em] text-ink tabular">
              {fmtUSD(r.bands[0].usdLow)} – {fmtUSD(r.bands[r.bands.length-1].usdHigh)}
            </dd>
          </div>
          <div className="rounded-lg border border-line bg-surface/90 p-4 shadow-xs backdrop-blur">
            <dt className="text-xs font-semibold text-ink-4">NGN / year, all levels</dt>
            <dd className="mt-1 text-2xl font-extrabold tracking-[-0.02em] text-ink tabular">
              {fmtNGN(r.bands[0].nairaLow)} – {fmtNGN(r.bands[r.bands.length-1].nairaHigh)}
            </dd>
          </div>
        </dl>
      </MarketingHero>

      <Container size="narrow" className="space-y-6 pb-16 sm:pb-24">
        {/* Salary table */}
        <Card padding="none" className="overflow-hidden">
          <div className="flex items-center gap-3 border-b border-line px-5 py-4 sm:px-6">
            <IconBadge tone="primary" size="sm"><Banknote /></IconBadge>
            <h2 className="text-[17px] font-bold tracking-[-0.015em] text-ink">Salary bands by level</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface-2">
                <tr>
                  <th scope="col" className="px-4 py-3 text-left text-xs font-bold uppercase tracking-[0.12em] text-ink-4 sm:px-6">Level</th>
                  <th scope="col" className="px-4 py-3 text-left text-xs font-bold uppercase tracking-[0.12em] text-ink-4 sm:px-6">USD<span className="sm:hidden"> · NGN</span> / year</th>
                  <th scope="col" className="hidden px-6 py-3 text-left text-xs font-bold uppercase tracking-[0.12em] text-ink-4 sm:table-cell">NGN / year</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {r.bands.map(b => (
                  <tr key={b.level}>
                    <th scope="row" className="px-4 py-4 text-left font-bold text-ink sm:px-6">{b.level}</th>
                    <td className="px-4 py-4 sm:px-6">
                      <span className="block font-semibold text-ink-2 tabular">{fmtUSD(b.usdLow)} – {fmtUSD(b.usdHigh)}</span>
                      <span className="mt-0.5 block text-[13px] font-medium text-ink-3 tabular sm:hidden">{fmtNGN(b.nairaLow)} – {fmtNGN(b.nairaHigh)}</span>
                      <span aria-hidden="true" className="relative mt-2 block h-1.5 w-full max-w-[180px] rounded-full bg-surface-3">
                        <span
                          className="absolute inset-y-0 rounded-full bg-gradient-to-r from-primary to-accent"
                          style={{ left: `${(b.usdLow / scaleMax) * 100}%`, width: `${((b.usdHigh - b.usdLow) / scaleMax) * 100}%` }}
                        />
                      </span>
                    </td>
                    <td className="hidden px-6 py-4 font-semibold text-ink-2 tabular sm:table-cell">{fmtNGN(b.nairaLow)} – {fmtNGN(b.nairaHigh)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Skills */}
        <Card padding="lg">
          <h2 className="text-[17px] font-bold tracking-[-0.015em] text-ink">Skills employers actually pay for</h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {r.skills.map(s => (
              <li key={s}>
                <Badge tone="neutral" className="h-8 px-3 text-[13px]">{s}</Badge>
              </li>
            ))}
          </ul>
        </Card>

        {/* Methodology */}
        <Card variant="inset" padding="lg" className="flex gap-4">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-ink-4" aria-hidden="true" />
          <div>
            <h2 className="text-[15px] font-bold text-ink">About these ranges</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-3">
              These are indicative ranges for fully-remote roles, not live data from listings. Pay varies with the employer, where they hire and the type of contract, so always check the pay published on each listing. NGN figures convert the USD bands at a reference rate of ₦1,500 to $1. Senior bands assume 5+ years’ experience and fully-remote contracts with US, UK or EU companies.
            </p>
          </div>
        </Card>
      </Container>

      <MarketingCta
        title={`See live ${r.role} listings`}
        description={`Remote jobs on RiveTalent AI — filter by role, level, and country. Day Pass from ${PLAN_PRICE.dayPass}.`}
        actions={
          <>
            <Link href={jobsHref} className={cn(buttonVariants({ variant: 'primary', size: 'xl' }), 'h-auto min-h-[56px] whitespace-normal py-3 text-center')}>
              Browse {r.role} jobs <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link href="/salary-guide" className={buttonVariants({ variant: 'outline-light', size: 'xl' })}>
              All salary benchmarks
            </Link>
          </>
        }
      />
    </>
  );
}
