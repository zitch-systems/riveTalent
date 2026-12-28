// app/salary-guide/page.tsx — Hub for per-role salary benchmarks.
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, TrendingUp, Code2, Palette, Boxes, BarChart3, Megaphone, Handshake, LifeBuoy, Banknote } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { SALARY_ROLES } from '@/lib/seo-extra';
import { IconBadge } from '@/components/ui/primitives';
import { MarketingHero } from '@/components/marketing/MarketingHero';
import { MarketingSection } from '@/components/marketing/MarketingSection';
import { MarketingCta } from '@/components/marketing/MarketingCta';

const BASE = 'https://www.rivetalent.com';

export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: 'Remote Salary Guide 2026 — Engineering, Design, PM, Marketing',
  description: 'Benchmark salaries for remote engineering, design, product, marketing, and sales roles in 2026. USD + Naira ranges by experience level. Updated quarterly.',
  alternates: { canonical: `${BASE}/salary-guide` },
  openGraph: {
    title: '2026 Remote Salary Guide — by Role and Level',
    description: 'Honest USD + Naira salary ranges for 15+ remote roles across engineering, design, product, marketing, sales, and ops.',
    url: `${BASE}/salary-guide`,
    type: 'website',
  },
};

const CAT_LABEL: Record<string, string> = {
  engineering: 'Engineering', design: 'Design', product: 'Product',
  data: 'Data & Analytics', marketing: 'Marketing', sales: 'Sales', ops: 'Operations & Success',
};

const CAT_ICON: Record<string, LucideIcon> = {
  engineering: Code2, design: Palette, product: Boxes,
  data: BarChart3, marketing: Megaphone, sales: Handshake, ops: LifeBuoy,
};

export default function SalaryGuideHub() {
  const grouped: Record<string, typeof SALARY_ROLES[number][]> = {};
  for (const r of SALARY_ROLES) (grouped[r.category] ||= []).push(r);

  return (
    <>
      <MarketingHero
        pill="2026 salary guide"
        pillIcon={<TrendingUp />}
        title="Remote salary benchmarks"
        lead={`Indicative USD salary ranges for ${SALARY_ROLES.length} remote roles by experience level, with Naira equivalents on each role page. They’re estimates, not live data, so always check the pay published on each listing.`}
      >
        <nav aria-label="Salary guide categories" className="mt-8">
          <ul className="flex flex-wrap gap-2">
            {Object.keys(grouped).map(cat => {
              const Icon = CAT_ICON[cat] ?? Banknote;
              return (
                <li key={cat}>
                  <a
                    href={`#${cat}`}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-line bg-surface/90 px-4 text-sm font-semibold text-ink-2 shadow-xs transition-colors hover:border-primary/40 hover:text-ink sm:min-h-[40px]"
                  >
                    <Icon className="h-4 w-4 text-primary-ink" aria-hidden="true" />
                    {CAT_LABEL[cat] ?? cat}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
      </MarketingHero>

      <MarketingSection className="pt-6 sm:pt-10">
        <div className="space-y-14 sm:space-y-16">
          {Object.entries(grouped).map(([cat, roles]) => {
            const Icon = CAT_ICON[cat] ?? Banknote;
            return (
              <section key={cat} id={cat} aria-labelledby={`${cat}-title`} className="scroll-mt-28">
                <div className="flex items-center gap-3 border-b border-line pb-4">
                  <IconBadge tone="primary" size="sm"><Icon /></IconBadge>
                  <h2 id={`${cat}-title`} className="text-xl font-extrabold tracking-[-0.02em] text-ink">{CAT_LABEL[cat] ?? cat}</h2>
                  <span className="ml-auto text-sm font-medium text-ink-4">{roles.length} {roles.length === 1 ? 'role' : 'roles'}</span>
                </div>
                <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {roles.map(r => (
                    <Link
                      key={r.slug}
                      href={`/salary-guide/${r.slug}`}
                      className="group flex flex-col rounded-lg border border-line bg-surface p-5 shadow-card transition-[box-shadow,transform,border-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary motion-reduce:hover:translate-y-0 sm:p-6"
                    >
                      <h3 className="text-[17px] font-bold tracking-[-0.015em] text-ink transition-colors group-hover:text-primary-ink">{r.role}</h3>
                      <p className="mb-5 mt-2 line-clamp-2 text-sm leading-relaxed text-ink-3">{r.blurb}</p>
                      <div className="mt-auto flex flex-wrap items-end justify-between gap-3 border-t border-line pt-4">
                        <div className="min-w-0">
                          <p className="text-xs font-bold uppercase tracking-[0.12em] text-ink-4">Range, all levels</p>
                          <p className="mt-1 text-lg font-extrabold tracking-[-0.02em] text-ink tabular">
                            ${(r.bands[0].usdLow/1000).toFixed(0)}k – ${(r.bands[r.bands.length-1].usdHigh/1000).toFixed(0)}k <span className="text-xs font-semibold tracking-normal text-ink-4">USD</span>
                          </p>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold text-primary-ink">
                          See salary bands <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </MarketingSection>

      <MarketingCta
        title="Put the numbers to work"
        description="Browse remote roles for free, save the ones worth a closer look and apply when you’re ready."
      />
    </>
  );
}
