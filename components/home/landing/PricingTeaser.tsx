import Link from 'next/link';
import { Check, ArrowRight } from 'lucide-react';
import { PLAN_AMOUNTS_KOBO } from '@/lib/paystack/plans';
import { Container, SectionHeading, Badge } from '@/components/ui/primitives';
import { buttonVariants } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

// Landing pricing teaser. Amounts come from lib/paystack/plans.ts (the same
// source checkout validates against), so the page can't drift from billing.
// CTAs route to /register; plan selection and checkout live on /pricing.
const naira = (kobo: number) => `₦${(kobo / 100).toLocaleString('en-NG')}`;

// Feature lists mirror app/pricing/page.tsx (the plan-selection page).
const TIERS = [
  {
    name: 'Free',
    price: '₦0',
    per: 'forever',
    tag: 'Browse everything, apply free in your first week.',
    features: ['Browse the full remote jobs directory', '3 free applications in your first week', 'Search, filters and saved jobs', 'Career tools'],
    cta: 'Create free account',
    href: '/register',
  },
  {
    name: 'Day Pass',
    price: naira(PLAN_AMOUNTS_KOBO.daily),
    per: '24 hours',
    tag: 'One focused day of applying.',
    features: ['Up to 10 job applications', 'All apply links and contact emails', 'CV upload and auto-apply', 'No subscription, no auto-renew'],
    cta: 'Get a Day Pass',
    href: '/pricing',
  },
  {
    name: 'Pro',
    price: naira(PLAN_AMOUNTS_KOBO.pro),
    per: 'month',
    tag: 'Everything you need, month after month.',
    features: ['All apply links and contact emails', 'CV upload and auto-apply', 'Full application tracker', 'Ongoing job alerts and priority support'],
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
          description={`Browsing is free forever and every new account gets 3 free applications. Pro is also available yearly for ${naira(PLAN_AMOUNTS_KOBO.pro_annual)}.`}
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
              {t.popular && <Badge tone="primary" className="absolute -top-3 left-7 bg-primary text-white">Most popular</Badge>}
              <div className={cn('text-base font-bold', t.popular ? 'text-white' : 'text-ink')}>{t.name}</div>
              <p className={cn('mt-1 text-sm', t.popular ? 'text-white/70' : 'text-ink-3')}>{t.tag}</p>
              <div className="mt-6 flex items-baseline gap-1.5">
                <span className={cn('text-[40px] font-extrabold leading-none tracking-[-0.03em]', t.popular ? 'text-white' : 'text-ink')}>{t.price}</span>
                <span className={cn('text-sm', t.popular ? 'text-white/60' : 'text-ink-4')}>/ {t.per}</span>
              </div>
              <ul className="mb-8 mt-7 space-y-3 text-[15px]">
                {t.features.map(f => (
                  <li key={f} className={cn('flex items-start gap-2.5', t.popular ? 'text-white/85' : 'text-ink-2')}>
                    <Check className={cn('mt-0.5 h-4 w-4 shrink-0', t.popular ? 'text-accent-light' : 'text-primary')} aria-hidden="true" />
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
