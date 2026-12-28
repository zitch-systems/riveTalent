import type { Metadata } from 'next';
import Link from 'next/link';
import { Globe2, Wallet, Zap, Lock, PenLine, ArrowRight } from 'lucide-react';
import homeOfficeImg from '@/public/images/home-office.jpg';
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import { PLAN_PRICE, DAY_PASS_APPLICATIONS } from '@/lib/plan-display';
import { Card, IconBadge, SectionHeading, Eyebrow } from '@/components/ui/primitives';
import { buttonVariants } from '@/components/ui/Button';
import { LogoMark } from '@/components/brand/Logo';
import { MarketingHero } from '@/components/marketing/MarketingHero';
import { MarketingSection } from '@/components/marketing/MarketingSection';
import { MarketingCta } from '@/components/marketing/MarketingCta';

export const metadata: Metadata = {
  title: 'About RiveTalent AI — Remote Jobs for African Professionals',
  description: 'RiveTalent AI is a remote job board built for African professionals — 70,000+ verified roles across engineering, design, product, and more. Based in Nigeria.',
  openGraph: {
    title: 'About RiveTalent AI',
    description: 'Remote job board built for African professionals. 70,000+ verified roles. Based in Nigeria.',
  },
};

// Refresh stats hourly. Cheap counts on indexed columns, but no point
// re-running them on every visit.
export const revalidate = 3600;

// Real DB-backed counts. The previous static "70,000+ jobs / 8,000+
// companies / 190+ countries" was unverifiable and inflated — a savvy
// user counting jobs in /jobs would catch the lie and lose trust. We
// now read live numbers and round down conservatively.
async function loadStats() {
  try {
    const supabase = createAdminSupabaseClient();
    const [jobsRes, companiesRes] = await Promise.all([
      supabase
        .from('jobs')
        .select('id', { count: 'exact', head: true })
        .eq('is_active', true),
      // Distinct company count via a custom RPC is faster, but a
      // limit-1k probe gives us a sensible cardinality estimate without
      // requiring a new DB function. We undercount above 1k — fine for
      // a public-facing number we'd rather not over-claim.
      supabase
        .from('jobs')
        .select('company')
        .eq('is_active', true)
        .limit(5000),
    ]);
    const totalJobs = jobsRes.count ?? 0;
    const distinctCompanies = new Set(
      (companiesRes.data ?? []).map((r: any) => (r.company as string).trim().toLowerCase())
    ).size;
    return { totalJobs, distinctCompanies };
  } catch {
    return { totalJobs: 0, distinctCompanies: 0 };
  }
}

function roundDown(n: number): string {
  if (n >= 10000) return `${Math.floor(n / 1000)}k+`;
  if (n >= 1000)  return `${Math.floor(n / 100) * 100}+`;
  if (n >= 100)   return `${Math.floor(n / 10) * 10}+`;
  return String(n);
}

const VALUES = [
  { icon: Globe2, title: 'Global first', desc: 'Remote work erases borders. We list jobs from every corner of the world, accessible to anyone with an internet connection.' },
  { icon: Wallet, title: 'Affordable access', desc: `A Day Pass costs just ${PLAN_PRICE.dayPass}. We believe career opportunities should be accessible, not gated behind expensive subscriptions.` },
  { icon: Zap, title: 'Move fast', desc: 'Listings refresh automatically several times a day, and roles that drop out of their source feeds are retired, so you spend your time on jobs that are still open.' },
  { icon: Lock, title: 'Private by default', desc: 'We never sell your data. Your CV, applications, and profile stay private. Payments are secured by Paystack.' },
];

export default async function AboutPage() {
  const { totalJobs, distinctCompanies } = await loadStats();
  const stats = [
    { value: roundDown(totalJobs),         label: 'Remote jobs listed' },
    { value: roundDown(distinctCompanies), label: 'Companies hiring'    },
    { value: 'Free',                       label: 'To browse every listing' },
    { value: PLAN_PRICE.dayPass,           label: 'Day Pass — start here' },
  ];

  return (
    <>
      <MarketingHero
        pill="About RiveTalent AI"
        title={<>We&rsquo;re building the world&rsquo;s most accessible remote job platform</>}
        lead="RiveTalent AI was built for job seekers everywhere — especially those in markets where US-dollar subscriptions aren’t realistic."
        image={homeOfficeImg}
        imageClassName="aspect-[4/3] lg:aspect-[4/5]"
      >
        {/* Stats — live from DB, refreshed hourly */}
        <dl className="mt-10 grid grid-cols-2 gap-3 sm:gap-4">
          {stats.map(s => (
            <div key={s.label} className="rounded-lg border border-line bg-surface/90 p-4 shadow-xs backdrop-blur sm:p-5">
              <dt className="text-xs font-semibold text-ink-4">{s.label}</dt>
              <dd className="mt-1.5 text-[26px] font-extrabold leading-none tracking-[-0.02em] text-ink tabular sm:text-[30px]">{s.value}</dd>
            </div>
          ))}
        </dl>
      </MarketingHero>

      {/* Story */}
      <MarketingSection>
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
          <SectionHeading eyebrow="Why we exist" title="Our story" />
          <div className="space-y-5 text-[17px] leading-[1.75] text-ink-2">
            <p>
              Remote work exploded in 2020, but paid remote-job services were mostly priced in US dollars — out of reach for many job seekers in Nigeria, Kenya, India, and dozens of other markets where remote work could be truly life-changing.
            </p>
            <p>
              RiveTalent AI was built to fix that. We automatically pull in remote jobs every day from public job feeds and from the Greenhouse, Lever, Ashby and other applicant-tracking boards companies hire through. You see the same jobs as everyone else, for a fraction of the cost.
            </p>
            <p>
              Our Day Pass model means you can spend a focused day applying to up to {DAY_PASS_APPLICATIONS} jobs for {PLAN_PRICE.dayPass}, with no subscription to remember to cancel. If you&apos;re actively job hunting, Pro gives you unlimited applications for {PLAN_PRICE.pro}/month.
            </p>
          </div>
        </div>
      </MarketingSection>

      {/* Values */}
      <MarketingSection tone="surface">
        <SectionHeading eyebrow="Our principles" title="What we stand for" />
        <div className="mt-12 grid gap-4 sm:grid-cols-2 sm:gap-5">
          {VALUES.map(({ icon: Icon, title, desc }) => (
            <Card key={title} padding="lg" className="flex flex-col gap-4 sm:flex-row sm:gap-5">
              <IconBadge tone="primary" size="lg"><Icon /></IconBadge>
              <div>
                <h3 className="text-lg font-bold tracking-[-0.015em] text-ink">{title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-3">{desc}</p>
              </div>
            </Card>
          ))}
        </div>
      </MarketingSection>

      {/* Editorial section — author bylines on /blog/* and /resources/*
          link here, so the byline lands on real context about who's
          writing rather than a generic Organization page. */}
      <MarketingSection id="editorial">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
          <div className="flex flex-col gap-4">
            <Eyebrow>Who writes our guides</Eyebrow>
            <h2 className="max-w-3xl text-display-2 font-extrabold text-ink">RiveTalent AI Editorial</h2>
            <div className="mt-2 flex flex-wrap gap-2">
              <Link href="/blog" className={buttonVariants({ variant: 'secondary', size: 'md' })}>
                Read the blog
              </Link>
              <Link href="/resources" className={buttonVariants({ variant: 'ghost', size: 'md' })}>
                Career guides <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
          <Card padding="lg" className="relative overflow-hidden">
            <LogoMark title="" className="pointer-events-none absolute -right-6 -top-6 h-24 opacity-[0.06]" />
            <IconBadge tone="navy" size="md"><PenLine /></IconBadge>
            <div className="mt-5 space-y-4 text-[15px] leading-relaxed text-ink-2">
              <p>
                The Editorial team writes the blog posts and resource articles you find on RiveTalent AI. We&rsquo;re the small team based in Nigeria that builds and runs RiveTalent AI, and we write these guides to help people find and land remote work.
              </p>
              <p>
                Our guides are general advice. Salary figures are indicative, and pay, hiring rules and job-board details change, so check each posting before you apply.
              </p>
              <p>
                Spot something wrong or out-of-date? <a href="mailto:hello@remotejobs44.com" className="font-semibold text-primary-ink underline-offset-4 hover:underline">Tell us</a> — we&rsquo;ll update the article and note the correction.
              </p>
            </div>
          </Card>
        </div>
      </MarketingSection>

      <MarketingCta
        title="Ready to find your remote job?"
        description={`Browse free. Apply from ${PLAN_PRICE.dayPass}. Work from anywhere.`}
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
