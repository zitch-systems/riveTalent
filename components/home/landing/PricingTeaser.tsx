import Link from 'next/link';
import { Check, ArrowRight } from 'lucide-react';
import { PLAN_PRICE, FREE_TRIAL_APPLICATIONS, FREE_TRIAL_DAYS, DAY_PASS_APPLICATIONS } from '@/lib/plan-display';
import { Container, SectionHeading, Badge } from '@/components/ui/primitives';
import { buttonVariants } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

// Landing pricing teaser. Prices and limits come from lib/plan-display.ts
// (billing config + free-trial rules) and features match the server's plan
// checks (lib/auth/requester-plan.ts), so the page can't drift from billing.
// CTAs route to /register; plan selection and checkout live on /pricing.

// Feature lists mirror app/pricing/page.tsx (the plan-selection page).
const TIERS = [
  {
    name: 'Free',
    price: '₦0',
    per: 'forever',
    tag: 'Browse everything, apply free in your first week.',
    features: ['Browse the full remote jobs directory', `${FREE_TRIAL_APPLICATIONS} free applications in your first ${FREE_TRIAL_DAYS} days`, 'Search, filters and saved jobs', 'Career tools, with 1 AI CV review and 1 Interview Prep a day'],
    cta: 'Create free account',
    href: '/register',
  },
  {
    name: 'Day Pass',
    price: PLAN_PRICE.dayPass,
    per: '24 hours',
    tag: 'One focused day of applying.',
    features: [`Up to ${DAY_PASS_APPLICATIONS} job applications`, 'All apply links and contact emails', 'Keep your CV file on your profile', '20 AI CV reviews and Interview Preps a day', 'No subscription, no auto-renew'],
    cta: 'Get a Day Pass',
    href: '/pricing',
  },
  {
    name: 'Pro',
    price: PLAN_PRICE.pro,
    per: 'month',
    tag: 'Everything you need, month after month.',
    features: ['Unlimited applications', 'See every employer’s name', 'All apply links and contact emails', '20 AI CV reviews and Interview Preps a day', 'Job alerts and priority support'],
    cta: 'Go Pro',
    href: '/pricing',
    popular: true,
  },
];

export function PricingTeaser() {
  return (
    <section id="pricing" className="scroll-mt-24 bg-surface py-20 sm:py-28 dark:bg-night-900">
      <Container>
        <SectionHeading
          align="center"
          eyebrow="Simple pricing"
          title="Search free. Pay only when you’re ready to apply."
          description={`Browsing is free forever and every new account gets ${FREE_TRIAL_APPLICATIONS} free applications in its first ${FREE_TRIAL_DAYS} days. Pro is also available yearly for ${PLAN_PRICE.proAnnual}.`}
        />

        <div className="mx-auto mt-14 grid max-w-5xl gap-5 lg:grid-cols-3 lg:items-stretch">
          {TIERS.map(t => (
            <div
              key={t.name}
              className={cn(
                'relative flex flex-col rounded-xl border p-7',
                t.popular
                  ? 'border-transparent bg-navy text-white shadow-float ring-1 ring-navy dark:bg-night-800 dark:ring-primary/50'
                  : 'border-line bg-canvas dark:bg-night-850',
              )}
            >
              {t.popular && <Badge tone="primary" className="absolute -top-3 left-7 bg-primary text-white">Recommended</Badge>}
              <div className={cn('text-base font-bold', t.popular ? 'text-white' : 'text-ink')}>{t.name}</div>
              <p className={cn('mt-1 text-sm', t.popular ? 'text-white/70' : 'text-ink-3')}>{t.tag}</p>
              <div className="mt-6 flex items-baseline gap-1.5">
                <span className={cn('text-[40px] font-extrabold leading-none tracking-[-0.03em]', t.popular ? 'text-white' : 'text-ink')}>{t.price}</span>
                <span className={cn('text-sm', t.popular ? 'text-white/60' : 'text-ink-4')}>/ {t.per}</span>
              </div>
              <ul className="mb-8 mt-7 space-y-3 text-[15px]">
                {t.features.map(f => (
                  <li key={f} className={cn('flex items-start gap-2.5', t.popular ? 'text-white/85' : 'text-ink-2')}>
                    <Check className={cn('mt-0.5 h-4 w-4 shrink-0', t.popular ? 'text-brand-300' : 'text-primary')} aria-hidden="true" />
                    {f}
                  </li>
                ))}
              </ul>
              <Link
                href={t.href}
                className={cn('mt-auto', buttonVariants({ variant: t.popular ? 'primary' : 'secondary', size: 'lg', block: true }))}
              >
                {t.cta}
              </Link>
            </div>
          ))}
        </div>

        <p className="mt-10 text-center">
          <Link href="/pricing" className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-primary-ink hover:underline">
            Compare all plans <ArrowRight className="h-4 w-4" />
          </Link>
        </p>
      </Container>
    </section>
  );
}
