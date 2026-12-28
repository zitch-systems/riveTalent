'use client';
// app/pricing/page.tsx
import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Check, X, Zap, Clock, Calendar, Search, ShieldCheck, RotateCcw, Hourglass, CircleCheck,
  ArrowRight, Plus, CalendarCheck, type LucideIcon,
} from 'lucide-react';
import { useAuthStore } from '@/lib/store';
import { usePaystack } from '@/hooks/usePaystack';
import { createClient, getAuthedUserSafe } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { resolveRole } from '@/lib/auth/redirect';
import { resolvePlan } from '@/lib/auth/plan';
import {
  PLAN_PRICE, FREE_TRIAL_APPLICATIONS, FREE_TRIAL_DAYS, DAY_PASS_APPLICATIONS,
  ANNUAL_SAVING, ANNUAL_PER_MONTH,
} from '@/lib/plan-display';
import { Container, Eyebrow, Badge, Skeleton, SectionHeading, AIBadge } from '@/components/ui/primitives';
import { Button, buttonVariants } from '@/components/ui/Button';

type PlanId = 'free' | 'daily' | 'pro' | 'pro_annual';

// Prices come from the billing config (lib/paystack/plans.ts, formatted by
// lib/plan-display.ts): the same amounts checkout charges. Every plan is a
// one-time Paystack charge for a fixed term (app/api/paystack/initialize), so
// no copy here may say a plan renews. Daily AI limits (1 free, 20 paid) follow
// app/api/ai/cv-review and app/api/ai/interview-prep. Feature lists follow the server's plan checks: apply links and CV
// upload for Day Pass and Pro (canSeePaidFields, app/api/cv), employer names
// and job alerts for Pro only (canSeeCompanyName, canUseJobAlerts in
// lib/auth/requester-plan.ts), and the Day Pass cap enforced in
// app/api/applications/route.ts.

type Plan = {
  id: PlanId;
  name: string;
  price: string;
  period: string;
  icon: LucideIcon;
  desc: string;
  cta: string;
  /** The recommended plan: the one card drawn in navy. */
  featured: boolean;
  /** Short label pinned to the top of the card. */
  flag: { text: string; tone: 'primary' | 'success' } | null;
  /** `ai` marks the one model-backed line (CV review and Interview Prep). */
  features: { text: string; ok: boolean; ai?: boolean }[];
};

const PLANS: Plan[] = [
  {
    id: 'free',
    name: 'Free',
    price: '₦0',
    period: 'forever',
    icon: Search,
    desc: `Browse every job and apply free in your first ${FREE_TRIAL_DAYS} days.`,
    cta: 'Start free',
    featured: false,
    flag: null,
    features: [
      { text: 'Browse the full remote jobs directory', ok: true },
      { text: 'Search, filters and saved jobs', ok: true },
      { text: 'Career tools', ok: true },
      { text: 'CV review and Interview Prep, 1 a day each', ok: true, ai: true },
      { text: `${FREE_TRIAL_APPLICATIONS} free applications in your first ${FREE_TRIAL_DAYS} days`, ok: true },
      { text: 'Apply links & contact emails', ok: false },
      { text: 'Employer names', ok: false },
      { text: 'Job alerts', ok: false },
    ],
  },
  {
    id: 'daily',
    name: 'Day Pass',
    price: PLAN_PRICE.dayPass,
    period: '/ 24 hours',
    icon: Clock,
    desc: `24 hours of apply access with up to ${DAY_PASS_APPLICATIONS} applications. Made for a focused job-hunt day.`,
    cta: 'Get Day Pass',
    featured: false,
    flag: null,
    features: [
      { text: 'Everything in Free', ok: true },
      { text: `Up to ${DAY_PASS_APPLICATIONS} job applications`, ok: true },
      { text: 'All apply links & contact emails', ok: true },
      { text: 'Keep your CV file on your profile', ok: true },
      { text: 'CV review and Interview Prep, 20 a day each', ok: true, ai: true },
      { text: 'One-time payment, no auto-renew', ok: true },
      { text: 'Employer names', ok: false },
      { text: 'Job alerts', ok: false },
      { text: 'Priority support', ok: false },
    ],
  },
  {
    id: 'pro',
    name: 'Pro Monthly',
    price: PLAN_PRICE.pro,
    period: '/ month',
    icon: Zap,
    desc: 'Everything you need to land your remote job, month after month.',
    cta: 'Get Pro',
    featured: true,
    flag: { text: 'Recommended', tone: 'primary' },
    features: [
      { text: 'Everything in Free', ok: true },
      { text: 'Unlimited applications', ok: true },
      { text: 'See every employer’s name', ok: true },
      { text: 'All apply links & contact emails', ok: true },
      { text: 'Keep your CV file on your profile', ok: true },
      { text: 'Job alerts', ok: true },
      { text: 'CV review and Interview Prep, 20 a day each', ok: true, ai: true },
      { text: 'Priority support', ok: true },
      { text: 'One payment for 1 month, no auto-renew', ok: true },
    ],
  },
  {
    id: 'pro_annual',
    name: 'Pro Annual',
    price: PLAN_PRICE.proAnnual,
    period: '/ year',
    icon: Calendar,
    desc: `All of Pro, paid yearly. Save ${ANNUAL_SAVING} compared to monthly.`,
    cta: 'Get Pro Annual',
    featured: false,
    flag: { text: `Save ${ANNUAL_SAVING} a year`, tone: 'success' },
    features: [
      { text: 'Everything in Pro Monthly', ok: true },
      { text: `Save ${ANNUAL_SAVING} per year`, ok: true },
      { text: 'Priority support', ok: true },
      { text: 'One payment for 12 months, no auto-renew', ok: true },
    ],
  },
];

// Plan comparison. true / false render as included / not included; strings
// are shown as written. Same entitlements as the feature lists above.
type Cell = boolean | string;
const COMPARE: { label: string; ai?: boolean; cells: [Cell, Cell, Cell, Cell] }[] = [
  { label: 'Browse, search and filter jobs', cells: [true, true, true, true] },
  { label: 'Save jobs', cells: [true, true, true, true] },
  { label: 'Career tools', cells: [true, true, true, true] },
  { label: 'CV review and Interview Prep', ai: true, cells: ['1 a day each', '20 a day each', '20 a day each', '20 a day each'] },
  {
    label: 'Job applications',
    cells: [`${FREE_TRIAL_APPLICATIONS} in your first ${FREE_TRIAL_DAYS} days`, `Up to ${DAY_PASS_APPLICATIONS}`, 'Unlimited', 'Unlimited'],
  },
  { label: 'Apply links and contact emails', cells: [false, true, true, true] },
  { label: 'CV file upload', cells: [false, true, true, true] },
  { label: 'Employer names', cells: [false, false, true, true] },
  { label: 'Job alerts', cells: [false, false, true, true] },
  { label: 'Priority support', cells: [false, false, true, true] },
  { label: 'Billing', cells: ['Free forever', 'One payment, 24 hours', 'One payment, 1 month', 'One payment, 12 months'] },
];

const TRUST: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: ShieldCheck,
    title: 'Secure checkout by Paystack',
    body: 'Pay with a debit or credit card, bank transfer, USSD or mobile money. Payments are encrypted and PCI-compliant.',
  },
  {
    icon: RotateCcw,
    title: 'No plan auto-renews',
    body: 'Every plan is a single Paystack payment for a fixed period: 24 hours, 1 month or 12 months. When it ends, buy again from Plans if you want to.',
  },
  {
    icon: CalendarCheck,
    title: 'Access for the whole period',
    body: 'Your plan stays active until the end of the period you paid for, and Billing in your profile shows the exact end date.',
  },
];

const FAQS = [
  {
    q: 'What is the Day Pass?',
    a: `A one-time payment of ${PLAN_PRICE.dayPass} that unlocks apply links and contact emails for exactly 24 hours, with up to ${DAY_PASS_APPLICATIONS} job applications. It never renews. Employer names and job alerts come with Pro. Great if you want to spend a focused day applying to jobs.`,
  },
  {
    q: 'What does CV upload do?',
    a: 'Day Pass and Pro let you keep your CV file (PDF or Word, up to 5MB) on your profile, so it is ready whenever you apply. On job pages, a quick-copy panel helps you paste your details into the employer’s form. You always apply on the employer’s own site.',
  },
  {
    q: 'Does Pro renew automatically?',
    a: 'No. Pro Monthly is one payment for 1 month and Pro Annual is one payment for 12 months. Nothing is charged again: when your period ends, you can buy again from Plans. If you still have an older Pro subscription that renews, cancel it from Billing in your profile. You keep access until the end of the period you paid for.',
  },
  {
    q: 'What payment methods does Paystack support?',
    a: 'All major debit and credit cards, bank transfers, USSD and mobile money. Fully encrypted and PCI-compliant.',
  },
  {
    q: 'Is there a free trial?',
    a: `Yes. Every new account gets ${FREE_TRIAL_APPLICATIONS} free job applications during its first ${FREE_TRIAL_DAYS} days. After that (or once you’ve used all ${FREE_TRIAL_APPLICATIONS}), upgrade to a paid plan to keep applying. Browsing stays free forever.`,
  },
];

function PricingContent() {
  const searchParams = useSearchParams();
  const { user, isPro, isLoggedIn, setUser } = useAuthStore();
  const { pay, loading } = usePaystack();
  const [activePlan, setActivePlan] = useState<string | null>(null);
  const [successPlan, setSuccessPlan] = useState<string | null>(null);
  const paymentUnderReview = searchParams.get('payment_review') === '1';

  useEffect(() => {
    const success = searchParams.get('success');
    const plan    = searchParams.get('plan');
    if (success !== '1' || !plan) return;

    setSuccessPlan(plan);

    // Optimistically reflect the just-purchased plan in Zustand so the rest
    // of the UI (Header badge, dashboard, "Current Plan" markers) flips to
    // subscribed instantly. The poll below will reconcile against the DB once
    // the webhook has stamped profile.plan.
    // pro_annual + pro_monthly both bill as 'pro' in our schema.
    const optimisticPlan: 'daily' | 'pro' =
      plan === 'daily' ? 'daily' : 'pro';
    const { updateUser } = useAuthStore.getState();
    updateUser({ plan: optimisticPlan });

    // Poll Supabase until the plan is updated in DB (retry up to 10x, 1s apart).
    // The key invariant: while we're waiting for the webhook, we MUST NOT
    // stamp profile.plan='free' back into Zustand — that's exactly the
    // "subscribed → unsubscribed → subscribed" flicker.
    let attempts = 0;
    const maxAttempts = 10;

    async function syncProfile() {
      try {
        const supabase = createClient();
        // Use getAuthedUserSafe so a transient 401 during a post-redirect
        // token refresh doesn't silently kill the poll — that left the
        // user stuck on the optimistic plan with no DB reconciliation.
        const { user: authUser, status } = await getAuthedUserSafe(supabase);
        if (status === 'unauthed' || !authUser) return;
        if (status === 'transient') {
          if (attempts < maxAttempts) { attempts++; setTimeout(syncProfile, 1000); }
          return;
        }

        const { data: profile, error } = await supabase
          .from('profiles')
          .select('name,plan,role,created_at,profile_completion,plan_expires_at')
          .eq('id', authUser.id)
          .maybeSingle();

        // Profile lookup failed (RLS, transient, network) — don't downgrade
        // the user's in-memory plan to 'free'. Just retry until we get an
        // answer or give up after maxAttempts.
        if (error || !profile) {
          if (attempts < maxAttempts) {
            attempts++;
            setTimeout(syncProfile, 1000);
          }
          return;
        }

        const role = resolveRole({ profileRole: profile.role, email: authUser.email });
        const expiryMs = profile.plan_expires_at ? new Date(profile.plan_expires_at).getTime() : null;
        const hasFutureExpiry = expiryMs !== null && expiryMs >= Date.now();

        // Keep polling as long as the DB still says 'free' AND we don't yet
        // have proof of payment via plan_expires_at. Once the verify route
        // OR the webhook lands, one of those two will flip.
        const rawDbPlan = role === 'admin' ? 'admin' : (profile.plan ?? 'free');
        if (rawDbPlan === 'free' && !hasFutureExpiry && plan !== 'free' && attempts < maxAttempts) {
          attempts++;
          setTimeout(syncProfile, 1000);
          return;
        }

        const finalPlan = resolvePlan({
          role,
          dbPlan: profile.plan,
          planExpiresAt: profile.plan_expires_at,
          currentClientPlan: optimisticPlan,
        });

        setUser({
          id:    authUser.id,
          email: authUser.email!,
          name:  profile.name ?? authUser.email!.split('@')[0],
          plan:  finalPlan,
          role,
          joinedAt: profile.created_at ?? new Date().toISOString(),
          profileCompletion: profile.profile_completion ?? 20,
        });
      } catch {
        if (attempts < maxAttempts) {
          attempts++;
          setTimeout(syncProfile, 1000);
        }
      }
    }

    syncProfile();
  }, []);

  const currentPlan = user?.plan ?? 'free';

  function isCurrent(planId: string) {
    if (planId === 'free')       return currentPlan === 'free';
    if (planId === 'daily')      return currentPlan === 'daily';
    if (planId === 'pro')        return currentPlan === 'pro';
    if (planId === 'pro_annual') return currentPlan === 'pro'; // annual bills as 'pro'
    return false;
  }

  async function handleSubscribe(planId: string) {
    if (planId === 'free') { window.location.href = isLoggedIn() ? '/dashboard' : '/register'; return; }
    if (!isLoggedIn()) { window.location.href = `/login?next=/pricing`; return; }
    if (isCurrent(planId) || activePlan) return;   // prevent double-click
    setActivePlan(planId);
    // pay() redirects away on success — only reset if there's an error (handled inside pay)
    await pay({ plan: planId as 'daily' | 'pro' | 'pro_annual' });
    // Only reaches here on error (redirect didn't happen)
    setActivePlan(null);
  }


  // Read sign-in state from `user` (the hook value), not isLoggedIn(): during
  // hydration the hook still reports the server's signed-out state, so the
  // first render matches the server HTML. A plan is only marked current for
  // a signed-in member; signed-out visitors always get a working button.
  const signedIn = !!user;

  return (
    <>
      <div className="relative isolate overflow-hidden">
        {/* Backdrop: mist wash and blueprint grid, as on the landing hero */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[680px]">
          <div className="absolute inset-0 bg-gradient-to-b from-mist via-canvas to-canvas dark:from-night-900 dark:via-canvas" />
          <div className="absolute inset-0 bg-grid mask-radial opacity-60 dark:opacity-40" />
          <div className="absolute -right-40 -top-56 h-[560px] w-[560px] rounded-full bg-brand-400/20 blur-[130px] dark:bg-brand-600/15" />
        </div>

        <Container className="pt-10 sm:pt-16 lg:pt-20">
          {/* Payment success banner */}
          {successPlan && (
            <div role="status" className="mx-auto mb-10 flex max-w-3xl flex-col gap-4 rounded-lg border border-success/25 bg-success-soft p-5 sm:flex-row sm:items-center sm:gap-5 sm:p-6">
              <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-surface text-success-ink shadow-xs">
                <CircleCheck className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-base font-bold text-ink">Payment successful — welcome to {successPlan === 'daily' ? 'Day Pass' : successPlan === 'pro_annual' ? 'Pro Annual' : 'Pro'}!</p>
                <p className="mt-0.5 text-sm text-ink-2">Your account has been upgraded.</p>
              </div>
              <Link href="/dashboard" className={cn(buttonVariants({ variant: 'primary' }), 'w-full sm:w-auto')}>
                Go to dashboard <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          )}

          {/* Charge received but held for review (e.g. Day Pass bought while Pro is active) */}
          {paymentUnderReview && !successPlan && (
            <div role="status" className="mx-auto mb-10 flex max-w-3xl gap-4 rounded-lg border border-warning/30 bg-warning-soft p-5 sm:gap-5 sm:p-6">
              <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-surface text-warning-ink shadow-xs">
                <Hourglass className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-base font-bold text-ink">We received your payment and are reviewing it</p>
                <p className="mt-0.5 text-sm text-ink-2">Your current plan is unchanged. Our team will apply or refund this payment and email you shortly.</p>
              </div>
            </div>
          )}

          {/* Header */}
          <div className="mx-auto max-w-3xl text-center">
            <Eyebrow>Plans and pricing</Eyebrow>
            <h1 className="mt-5 text-display-2 font-extrabold text-ink">Plans for every job seeker</h1>
            <p className="mx-auto mt-5 max-w-2xl text-fluid-lead text-ink-3">
              Browse free forever and get {FREE_TRIAL_APPLICATIONS} free applications in your first {FREE_TRIAL_DAYS} days.
              Upgrade for apply links and contact emails from just {PLAN_PRICE.dayPass}.
            </p>
            <p className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm font-medium text-ink-3">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-primary-ink" aria-hidden="true" /> Secure checkout by Paystack
              </span>
              <span className="inline-flex items-center gap-1.5">
                <RotateCcw className="h-4 w-4 text-primary-ink" aria-hidden="true" /> No plan auto-renews
              </span>
            </p>
          </div>
        </Container>

        <Container size="wide" className="pb-16 pt-12 sm:pb-20 sm:pt-14">
          {/* Plans grid. From sm up each card spans four subgrid rows (intro,
              price, action, features) so those line up across the row. */}
          <div className="grid gap-x-5 gap-y-10 sm:grid-cols-2 xl:grid-cols-4">
            {PLANS.map(plan => {
              const isActive = activePlan === plan.id;
              const planIsCurrent = signedIn && isCurrent(plan.id);
              const label = isActive
                ? 'Processing…'
                : planIsCurrent ? 'Current plan'
                : plan.id === 'free' && signedIn ? 'Go to dashboard'   // the free action opens the dashboard for paid members
                : plan.cta;
              return (
                <PlanCard
                  key={plan.id}
                  plan={plan}
                  label={label}
                  current={planIsCurrent}
                  processing={isActive}
                  disabled={isActive || planIsCurrent || (activePlan !== null && !isActive)}
                  onSelect={() => handleSubscribe(plan.id)}
                />
              );
            })}
          </div>

          <p className="mt-8 text-center text-[13px] text-ink-3">All prices are in Nigerian naira (NGN).</p>

          {/* Trust notes */}
          <ul className="mt-10 grid gap-6 rounded-xl border border-line bg-surface p-6 shadow-card sm:grid-cols-3 sm:gap-8 sm:p-8">
            {TRUST.map(({ icon: Icon, title, body }) => (
              <li key={title} className="flex gap-4">
                <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-[11px] bg-primary-soft text-primary-ink">
                  <Icon className="h-5 w-5" strokeWidth={1.9} />
                </span>
                <div className="min-w-0">
                  <p className="text-[15px] font-bold tracking-[-0.01em] text-ink">{title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-ink-3">{body}</p>
                </div>
              </li>
            ))}
          </ul>
        </Container>
      </div>

      {/* Comparison */}
      <section aria-labelledby="compare-heading" className="border-t border-line bg-surface py-20 sm:py-24 dark:bg-night-900">
        <Container size="wide">
          <SectionHeading
            as="h2"
            eyebrow="Compare"
            title={<span id="compare-heading">Compare plans</span>}
            description="What each plan unlocks, side by side."
          />
          <p className="mt-6 text-[13px] text-ink-3 sm:hidden">Swipe the table sideways to see every plan.</p>
          <div
            role="region"
            aria-label="Plan comparison table"
            tabIndex={0}
            className="relative mt-4 overflow-x-auto overscroll-x-contain rounded-xl border border-line bg-surface shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:mt-10"
          >
            <table className="w-full min-w-[680px] border-separate border-spacing-0 text-left text-sm">
              <caption className="sr-only">Features included in each plan</caption>
              <thead>
                <tr>
                  {/* The feature column stays pinned while the plans scroll on small screens */}
                  <th scope="col" className="sticky left-0 z-10 w-[148px] border-b border-r border-line bg-surface-2 px-4 py-4 text-[13px] font-semibold text-ink-3 sm:w-[28%] sm:border-r-0 sm:px-5">Feature</th>
                  {PLANS.map(p => (
                    <th
                      key={p.id}
                      scope="col"
                      className={cn('border-b border-line px-4 py-4 align-bottom', p.featured ? 'bg-primary-soft' : 'bg-surface-2')}
                    >
                      <span className={cn('block text-[15px] font-bold tracking-[-0.01em]', p.featured ? 'text-primary-soft-ink' : 'text-ink')}>
                        {p.name}
                      </span>
                      <span className="mt-0.5 block text-[13px] font-medium text-ink-3 tabular">
                        {p.price} {p.period}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {COMPARE.map((row, r) => {
                  // Row rules on the cells: the pinned column needs its own.
                  const rule = r < COMPARE.length - 1 && 'border-b border-line';
                  return (
                    <tr key={row.label}>
                      <th scope="row" className={cn('sticky left-0 z-10 border-r border-line bg-surface px-4 py-3.5 font-medium text-ink-2 sm:border-r-0 sm:px-5', rule)}>
                        {row.ai ? (
                          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
                            {row.label} <AIBadge size="sm" />
                          </span>
                        ) : row.label}
                      </th>
                      {row.cells.map((cell, i) => (
                        <td key={PLANS[i].id} className={cn('px-4 py-3.5 text-ink-2', rule, PLANS[i].featured && 'bg-primary-soft/50')}>
                          <CompareCell value={cell} />
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Container>
      </section>

      {/* FAQ */}
      <section className="py-20 sm:py-24">
        <Container className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
          <div>
            <SectionHeading eyebrow="Questions" title="Common questions" />
            <p className="mt-5 text-[15px] text-ink-3">
              More answers in the <Link href="/faq" className="font-semibold text-primary-ink underline-offset-4 hover:underline">full FAQ</Link>,
              or <Link href="/contact" className="font-semibold text-primary-ink underline-offset-4 hover:underline">contact us</Link>.
            </p>
          </div>
          <div className="divide-y divide-line border-y border-line">
            {FAQS.map((faq, i) => (
              <details key={faq.q} className="group py-1" open={i === 0}>
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-6 rounded-sm py-5 text-left text-[17px] font-semibold tracking-[-0.01em] text-ink marker:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary [&::-webkit-details-marker]:hidden">
                  {faq.q}
                  <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line text-ink-3 transition-[transform,background-color,color] duration-200 group-open:rotate-45 group-open:bg-navy group-open:text-white motion-reduce:transition-none dark:group-open:bg-primary">
                    <Plus className="h-4 w-4" />
                  </span>
                </summary>
                <p className="max-w-2xl pb-6 pr-12 text-[15px] leading-relaxed text-ink-3">{faq.a}</p>
              </details>
            ))}
          </div>
        </Container>
      </section>
    </>
  );
}

function CompareCell({ value }: { value: Cell }) {
  if (value === true) {
    return (
      <span className="inline-grid h-6 w-6 place-items-center rounded-full bg-success-soft text-success-ink">
        <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
        <span className="sr-only">Included</span>
      </span>
    );
  }
  if (value === false) {
    return (
      <span className="inline-grid h-6 w-6 place-items-center rounded-full bg-surface-2 text-ink-4">
        <X className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
        <span className="sr-only">Not included</span>
      </span>
    );
  }
  return <span className="font-medium text-ink">{value}</span>;
}

function PlanCard({ plan, label, current, processing, disabled, onSelect }: {
  plan: Plan; label: string; current: boolean; processing: boolean; disabled: boolean; onSelect: () => void;
}) {
  const featured = plan.featured;
  const Icon = plan.icon;
  return (
    <div
      className={cn(
        'relative flex flex-col gap-6 rounded-xl border p-6 sm:row-span-4 sm:grid sm:grid-rows-subgrid lg:p-7',
        featured
          ? 'border-transparent bg-navy text-white shadow-float ring-1 ring-navy dark:bg-night-800 dark:ring-primary/50'
          : 'border-line bg-surface shadow-card',
        current && !featured && 'ring-2 ring-primary/40',
      )}
    >
      {plan.flag && (
        <Badge
          tone={plan.flag.tone}
          className={cn(
            'absolute -top-3 left-6 shadow-xs lg:left-7',
            plan.flag.tone === 'primary' ? 'bg-primary text-white' : 'ring-1 ring-inset ring-success/30',
          )}
        >
          {plan.flag.text}
        </Badge>
      )}

      {/* Intro */}
      <div>
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className={cn(
              'grid h-10 w-10 shrink-0 place-items-center rounded-[11px]',
              featured ? 'bg-white/10 text-brand-200' : 'bg-primary-soft text-primary-ink',
            )}
          >
            <Icon className="h-5 w-5" strokeWidth={1.9} />
          </span>
          <h2 className={cn('text-lg font-bold tracking-[-0.015em]', featured ? 'text-white' : 'text-ink')}>
            {plan.name}
          </h2>
        </div>
        <p className={cn('mt-3 text-[14px] leading-relaxed', featured ? 'text-white/80' : 'text-ink-3')}>{plan.desc}</p>
      </div>

      {/* Price */}
      <div>
        <p className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
          <span className={cn('text-[40px] font-extrabold leading-none tracking-[-0.03em] tabular', featured ? 'text-white' : 'text-ink')}>
            {plan.price}
          </span>
          <span className={cn('text-sm font-medium', featured ? 'text-white/75' : 'text-ink-3')}>{plan.period}</span>
        </p>
        {plan.id === 'pro_annual' && (
          // Per-month framing for the annual plan, derived from
          // PLAN_AMOUNTS_KOBO. Kept as a guarded regression check in
          // tests/e2e/pricing.spec.ts (render it exactly once).
          <p className="mt-2 text-[13px] font-semibold text-primary-ink">= {ANNUAL_PER_MONTH}/mo</p>
        )}
      </div>

      {/* Action */}
      <div>
        <Button
          size="lg"
          block
          variant={featured ? 'primary' : 'secondary'}
          loading={processing}
          disabled={disabled}
          onClick={onSelect}
          className={cn(featured && 'focus-visible:ring-offset-navy dark:focus-visible:ring-offset-night-800')}
        >
          {current && !processing && <Check className="h-4 w-4" aria-hidden="true" />}
          {label}
        </Button>
      </div>

      {/* Features */}
      <ul className={cn('space-y-3 border-t pt-6 text-[14px] leading-snug', featured ? 'border-white/10' : 'border-line')}>
        {plan.features.map(f => (
          <li
            key={f.text}
            className={cn(
              'flex items-start gap-3',
              featured ? (f.ok ? 'text-white/90' : 'text-white/70') : (f.ok ? 'text-ink-2' : 'text-ink-3'),
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'mt-px grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full',
                featured
                  ? (f.ok ? 'bg-white/10 text-brand-200' : 'bg-white/5 text-white/60')
                  : (f.ok ? 'bg-primary-soft text-primary-ink' : 'bg-surface-2 text-ink-4'),
              )}
            >
              {f.ok ? <Check className="h-3 w-3" strokeWidth={3} /> : <X className="h-3 w-3" strokeWidth={2.5} />}
            </span>
            <span>
              {!f.ok && <span className="sr-only">Not included: </span>}
              {f.text}
              {f.ai && <AIBadge size="sm" className="ml-2 align-[1px]" />}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function PricingSkeleton() {
  return (
    <>
      <span className="sr-only" role="status">Loading plans…</span>
      <Container className="pt-10 sm:pt-16 lg:pt-20">
        <div className="mx-auto flex max-w-3xl flex-col items-center">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="mt-6 h-12 w-full max-w-lg" />
          <Skeleton className="mt-5 h-5 w-full max-w-xl" />
          <Skeleton className="mt-2 h-5 w-3/4 max-w-md" />
          <Skeleton className="mt-6 h-5 w-80 max-w-full" />
        </div>
      </Container>
      <Container size="wide" className="pb-16 pt-12 sm:pb-20 sm:pt-14">
        <div className="grid gap-x-5 gap-y-10 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-[560px] rounded-xl" />)}
        </div>
      </Container>
    </>
  );
}

export default function PricingPage() {
  return (
    <Suspense fallback={<PricingSkeleton />}>
      <PricingContent />
    </Suspense>
  );
}
