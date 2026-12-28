import type { Metadata } from 'next';
import Link from 'next/link';
import { Globe2, Wallet, Zap, Lock } from 'lucide-react';
import kigaliBoulevard from '@/public/images/scenes/kigali-boulevard.jpg';
import { PLAN_PRICE, DAY_PASS_APPLICATIONS } from '@/lib/plan-display';
import { fetchRemoteTotal } from '@/components/home/deep-ocean/data';
import { buttonVariants } from '@/components/ui/Button';
import { MarketingHero } from '@/components/marketing/MarketingHero';
import { MarketingSection } from '@/components/marketing/MarketingSection';
import { MarketingCta } from '@/components/marketing/MarketingCta';
import { cn } from '@/lib/utils';

export const metadata: Metadata = {
  title: { absolute: 'About RiveTalent AI — Remote Jobs for African Professionals' },
  description: 'RiveTalent AI is a remote job board built for African professionals, with roles across engineering, design, product and more. Based in Nigeria.',
  openGraph: {
    title: 'About RiveTalent AI',
    description: 'A remote job board built for African professionals. Based in Nigeria.',
  },
};

// Refresh the job count hourly.
export const revalidate = 3600;

function roundDown(n: number): string {
  if (n >= 10000) return `${Math.floor(n / 1000)}k+`;
  if (n >= 1000)  return `${Math.floor(n / 100) * 100}+`;
  if (n >= 100)   return `${Math.floor(n / 10) * 10}+`;
  return String(n);
}

const VALUES = [
  { icon: Globe2, title: 'Global first', desc: 'Remote work erases borders. We list remote jobs from companies around the world. Check each posting for where the employer hires.' },
  { icon: Wallet, title: 'Affordable access', desc: `A Day Pass costs just ${PLAN_PRICE.dayPass}. We believe career opportunities should be accessible, not gated behind expensive subscriptions.` },
  { icon: Zap, title: 'Move fast', desc: 'Company hiring boards are re-read in turns every 15 minutes and job feeds once a day. Roles that drop out of their source are retired.' },
  { icon: Lock, title: 'Private by default', desc: 'We never sell your data. Your CV, applications, and profile stay private. Payments are secured by Paystack.' },
];

export default async function AboutPage() {
  const remoteJobs = await fetchRemoteTotal();
  // A count that failed to load is left out, never shown as 0.
  const stats = [
    { value: roundDown(remoteJobs), label: 'Remote jobs listed' },
    { value: 'Free',                label: 'To browse every listing' },
    { value: PLAN_PRICE.dayPass,    label: 'Day Pass — start here' },
  ].filter(s => s.value !== '0');

  return (
    <>
      <MarketingHero
        size="md"
        title={<>We&rsquo;re building a remote job platform more people can afford</>}
        lead="RiveTalent AI was built for job seekers everywhere, especially those in markets where US-dollar subscriptions aren’t realistic."
        image={kigaliBoulevard}
        imageClassName="object-[52%_40%]"
      >
        {/* The job count is live from the database, refreshed hourly. */}
        <dl className="mt-8 grid auto-cols-fr grid-flow-col border-y border-line sm:mt-12">
          {stats.map((s, i) => (
            <div key={s.label} className={cn('py-5 pr-3 sm:py-7', i > 0 && 'border-l border-line pl-4 sm:pl-8')}>
              <dd className="tabular text-[26px] font-extrabold leading-none tracking-[-0.035em] text-ink sm:text-[38px]">{s.value}</dd>
              <dt className="mt-2 text-sm text-ink-3">{s.label}</dt>
            </div>
          ))}
        </dl>
      </MarketingHero>

      {/* Story */}
      <MarketingSection aria-labelledby="story-title" className="pb-10 pt-12 sm:pb-16 sm:pt-20">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-20">
          <h2 id="story-title" className="text-display-2 font-extrabold text-ink">Our story</h2>
          <div className="max-w-[62ch] space-y-5 text-md leading-[1.7] text-ink-2">
            <p>
              Remote work exploded in 2020, but paid remote-job services were mostly priced in US dollars — out of reach for many job seekers in Nigeria, Kenya, India, and dozens of other markets where remote work could be truly life-changing.
            </p>
            <p>
              RiveTalent AI was built to fix that. We automatically pull in remote jobs every day from public job feeds and from the Greenhouse, Lever, Ashby and other applicant-tracking boards companies hire through. Browsing every listing is free, and you apply on the employer&rsquo;s own site.
            </p>
            <p>
              Our Day Pass model means you can spend a focused day applying to up to {DAY_PASS_APPLICATIONS} jobs for {PLAN_PRICE.dayPass}, with no subscription to remember to cancel. If you&apos;re actively job hunting, Pro gives you unlimited applications for {PLAN_PRICE.pro}/month.
            </p>
          </div>
        </div>
      </MarketingSection>

      {/* Values */}
      <MarketingSection aria-labelledby="values-title" className="py-10 sm:py-16">
        <h2 id="values-title" className="text-display-2 font-extrabold text-ink">What we stand for</h2>
        <ul className="mt-4 divide-y divide-line sm:mt-10 sm:grid sm:grid-cols-2 sm:gap-x-14 sm:gap-y-10 sm:divide-y-0">
          {VALUES.map(({ icon: Icon, title, desc }) => (
            <li key={title} className="flex gap-4 py-5 sm:py-0">
              <Icon className="mt-0.5 h-6 w-6 shrink-0 text-primary dark:text-primary-ink" strokeWidth={1.9} aria-hidden="true" />
              <div>
                <h3 className="text-md font-bold tracking-[-0.015em] text-ink sm:text-lg">{title}</h3>
                <p className="mt-1.5 max-w-[52ch] text-base leading-relaxed text-ink-3">{desc}</p>
              </div>
            </li>
          ))}
        </ul>
      </MarketingSection>

      {/* Editorial section — author bylines on /blog/* and /resources/*
          link here, so the byline lands on real context about who's
          writing rather than a generic Organization page. */}
      <MarketingSection id="editorial" aria-labelledby="editorial-title" className="pt-10 sm:pt-16">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-20">
          <h2 id="editorial-title" className="text-display-2 font-extrabold text-ink">RiveTalent AI Editorial</h2>
          <div>
            <div className="max-w-[62ch] space-y-5 text-md leading-[1.7] text-ink-2">
              <p>
                The Editorial team writes the blog posts and resource articles you find on RiveTalent AI. We&rsquo;re the small team based in Nigeria that builds and runs RiveTalent AI, and we write these guides to help people find and land remote work.
              </p>
              <p>
                Our guides are general advice. Salary figures are indicative, and pay, hiring rules and job-board details change, so check each posting before you apply.
              </p>
              <p>
                Spot something wrong or out-of-date? <a href="mailto:hello@rivetalent.com" className="font-semibold text-primary-ink underline-offset-4 hover:underline">Tell us</a> — we&rsquo;ll update the article and note the correction.
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/blog" className={buttonVariants({ variant: 'secondary', size: 'md' })}>Read the blog</Link>
              <Link href="/resources" className={buttonVariants({ variant: 'secondary', size: 'md' })}>Career guides</Link>
            </div>
          </div>
        </div>
      </MarketingSection>

      <MarketingCta
        title="Ready to find your remote job?"
        description={`Browse free. Apply from ${PLAN_PRICE.dayPass}.`}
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
