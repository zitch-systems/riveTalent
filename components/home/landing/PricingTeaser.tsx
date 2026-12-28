import Link from 'next/link';
import { PLAN_PRICE, FREE_TRIAL_APPLICATIONS, FREE_TRIAL_DAYS, DAY_PASS_APPLICATIONS } from '@/lib/plan-display';
import { Container } from '@/components/ui/primitives';
import { buttonVariants } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

// Landing pricing teaser. Prices and limits come from lib/plan-display.ts
// (billing config + free-trial rules), so the page can't drift from billing.
// The full feature lists and checkout live on /pricing.
const TIERS = [
  {
    name: 'Free', price: '₦0', per: 'to browse',
    body: `Read every listing, save jobs, and send ${FREE_TRIAL_APPLICATIONS}\u00a0free applications in your first ${FREE_TRIAL_DAYS} days.`,
    cta: 'Create free account', href: '/register',
  },
  {
    name: 'Day Pass', price: PLAN_PRICE.dayPass, per: 'for 24 hours',
    body: `One focused day: up to ${DAY_PASS_APPLICATIONS} applications, with every apply link and contact email.`,
    cta: 'Get a Day Pass', href: '/pricing',
  },
  {
    name: 'Pro', price: PLAN_PRICE.pro, per: 'for a month',
    body: 'Unlimited applications, every employer’s name, job alerts and priority support.',
    cta: 'Go Pro', href: '/pricing', best: true,
  },
];

export function PricingTeaser() {
  return (
    <section id="pricing" aria-labelledby="pricing-title" className="scroll-mt-20 py-14 sm:py-24">
      <Container>
        <div className="grid gap-3 sm:gap-4 lg:grid-cols-3 lg:items-end">
          <h2 id="pricing-title" className="max-w-[17ch] text-display-2 font-extrabold text-ink lg:col-span-2">Search free. Pay when you’re ready to apply.</h2>
          <p className="max-w-[38ch] text-pretty text-base leading-relaxed text-ink-3 sm:text-md lg:pl-8">
            Every plan is one payment with no auto-renew. Pro is also {PLAN_PRICE.proAnnual} for a year.
          </p>
        </div>

        <ul className="mt-7 overflow-hidden rounded-xl border border-line bg-surface shadow-card sm:mt-12 lg:grid lg:grid-cols-3">
          {TIERS.map(({ name, price, per, body, cta, href, best }, i) => (
            <li
              key={name}
              className={cn(
                'flex flex-col p-5 sm:p-8',
                best ? 'bg-navy text-white dark:bg-primary/25' : i > 0 && 'border-t border-line lg:border-l lg:border-t-0',
              )}
            >
              <div className="flex items-baseline justify-between gap-4 lg:block">
                <h3 className="text-lg font-bold tracking-[-0.015em]">{name}</h3>
                <p className="lg:mt-5">
                  <b className="text-2xl font-extrabold tracking-[-0.03em] sm:text-3xl">{price}</b>{' '}
                  <span className={cn('text-sm', best ? 'text-white/75' : 'text-ink-3')}>{per}</span>
                </p>
              </div>
              <p className={cn('mt-2 text-[15px] leading-relaxed lg:mb-8 lg:mt-4', best ? 'text-white/80' : 'text-ink-3')}>{body}</p>
              <Link href={href} className={cn('mt-4 lg:mt-auto', buttonVariants({ variant: best ? 'primary' : 'secondary', block: true }))}>{cta}</Link>
            </li>
          ))}
        </ul>

        <p className="mt-5 text-center sm:mt-8">
          <Link href="/pricing" className="inline-flex min-h-[44px] items-center text-[15px] font-semibold text-primary-ink underline-offset-4 hover:underline">Compare all plans</Link>
        </p>
      </Container>
    </section>
  );
}
