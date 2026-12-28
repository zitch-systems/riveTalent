// app/salary-guide/page.tsx — Hub for per-role salary benchmarks.
import type { Metadata } from 'next';
import Link from 'next/link';
import nairobiTowers from '@/public/images/scenes/nairobi-towers.jpg';
import { SALARY_ROLES } from '@/lib/seo-extra';
import { MarketingHero } from '@/components/marketing/MarketingHero';
import { MarketingSection } from '@/components/marketing/MarketingSection';
import { ChipRow } from '@/components/marketing/ChipRow';
import { RangeBar } from '@/components/marketing/RangeBar';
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

const usd = (n: number) => `$${Math.round(n / 1000)}k`;

export default function SalaryGuideHub() {
  const grouped: Record<string, typeof SALARY_ROLES[number][]> = {};
  for (const r of SALARY_ROLES) (grouped[r.category] ||= []).push(r);

  // One scale for every bar, so roles can be compared at a glance.
  const top = Math.max(...SALARY_ROLES.map(r => r.bands[r.bands.length - 1].usdHigh));

  return (
    <>
      <MarketingHero
        title="Remote salary benchmarks"
        lead={`Indicative yearly pay for ${SALARY_ROLES.length} remote roles in 2026, with Naira equivalents on each role page. They’re estimates, not live data, so always check the pay published on each listing.`}
        image={nairobiTowers}
        imageClassName="object-[74%_40%] lg:object-[50%_35%]"
      >
        <ChipRow label="Salary guide categories" className="mt-6 sm:mt-10" items={Object.keys(grouped).map(cat => ({ href: `#${cat}`, label: CAT_LABEL[cat] ?? cat }))} />
      </MarketingHero>

      <MarketingSection className="pt-6 sm:pt-10">
        <p className="max-w-[80ch] text-pretty text-sm leading-relaxed text-ink-4">
          Yearly pay in US dollars, from junior to the most senior level. Every bar runs on the same scale, $0 to {usd(top)}.
        </p>
        {Object.entries(grouped).map(([cat, roles]) => (
          <section key={cat} id={cat} aria-labelledby={`${cat}-title`} className="scroll-mt-20 pt-8 sm:pt-12 lg:grid lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-14">
            <h2 id={`${cat}-title`} className="text-xl font-extrabold tracking-[-0.025em] text-ink sm:text-2xl">{CAT_LABEL[cat] ?? cat}</h2>
            <ul className="mt-1 divide-y divide-line sm:mt-3 lg:-mt-4">
              {roles.map(r => {
                const low = r.bands[0].usdLow;
                const high = r.bands[r.bands.length - 1].usdHigh;
                return (
                  <li key={r.slug}>
                    <Link href={`/salary-guide/${r.slug}`} className="group block rounded-sm py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:py-5">
                      <div className="flex items-baseline justify-between gap-4">
                        <h3 className="text-pretty text-md font-bold leading-snug tracking-[-0.015em] text-ink transition-colors group-hover:text-primary-ink">{r.role}</h3>
                        <p className="tabular shrink-0 text-base font-semibold text-ink-2">{usd(low)} to {usd(high)}</p>
                      </div>
                      <RangeBar low={low} high={high} max={top} className="mt-2.5" />
                      <p className="mt-2.5 hidden text-base leading-relaxed text-ink-3 sm:block">{r.blurb}</p>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </MarketingSection>

      <MarketingCta
        scene="lagos"
        title="Put the numbers to work"
        description="Browse remote roles for free, save the ones worth a closer look and apply when you’re ready."
      />
    </>
  );
}
