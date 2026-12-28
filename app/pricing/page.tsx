'use client';
// app/pricing/page.tsx
import { useState, useEffect, Suspense } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Check, ChevronDown, Minus, Plus } from 'lucide-react';
import { useAuthStore } from '@/lib/store';
import { usePaystack } from '@/hooks/usePaystack';
import { createClient, getAuthedUserSafe } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { CLIENT_USER_COLS, toClientUser } from '@/lib/auth/client-user';
import { canPurchase } from '@/lib/paystack/plans';
import {
  PLAN_PRICE, FREE_TRIAL_APPLICATIONS, FREE_TRIAL_DAYS, DAY_PASS_APPLICATIONS,
  ANNUAL_SAVING, ANNUAL_PER_MONTH,
} from '@/lib/plan-display';
import { Container } from '@/components/ui/primitives';
import { Button, buttonVariants } from '@/components/ui/Button';
import glassFins from '@/public/images/scenes/glass-fins.jpg';

type PlanId = 'free' | 'daily' | 'pro' | 'pro_annual';

// Prices come from the billing config (lib/paystack/plans.ts, formatted by
// lib/plan-display.ts): the same amounts checkout charges. Every plan is a
// one-time Paystack charge for a fixed term (app/api/paystack/initialize), so
// no copy here may say a plan renews. Daily AI limits (1 free, 20 paid; reading
// a CV 3 free) follow RIVE_LIMITS (lib/rive/types.ts) and the app/api/ai
// routes. Feature lists follow the server's plan checks: apply links and CV
// upload for Day Pass and Pro (canSeePaidFields, app/api/cv), employer names
// and job alerts for Pro only (canSeeCompanyName, canUseJobAlerts in
// lib/auth/requester-plan.ts), and the Day Pass cap enforced in
// app/api/applications/route.ts.

type Plan = {
  id: PlanId;
  name: string;
  price: string;
  period: string;
  desc: string;
  cta: string;
  /** The recommended plan: the one column drawn in navy. */
  featured: boolean;
  /** One short line under the plan's name. */
  note?: string;
  features: { text: string; ok: boolean }[];
};

const PLANS: Plan[] = [
  {
    id: 'free',
    name: 'Free',
    price: '₦0',
    period: 'forever',
    desc: `Browse every job and apply free in your first ${FREE_TRIAL_DAYS} days.`,
    cta: 'Start free',
    featured: false,
    features: [
      { text: 'Browse the full remote jobs directory', ok: true },
      { text: 'Search, filters and saved jobs', ok: true },
      { text: 'Rive AI tools and AI CV review, 1 a day each', ok: true },
      { text: 'Rive AI reads your CV, 3 times a day', ok: true },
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
    desc: `24 hours of apply access with up to ${DAY_PASS_APPLICATIONS} applications. Made for a focused job-hunt day.`,
    cta: 'Get Day Pass',
    featured: false,
    features: [
      { text: 'Everything in Free', ok: true },
      { text: `Up to ${DAY_PASS_APPLICATIONS} job applications`, ok: true },
      { text: 'All apply links & contact emails', ok: true },
      { text: 'Keep your CV file on your profile', ok: true },
      { text: 'Rive AI, CV reading and AI CV review, 20 a day each', ok: true },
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
    desc: 'Unlimited applications, every employer’s name and job alerts.',
    cta: 'Get Pro',
    featured: true,
    note: 'Recommended',
    features: [
      { text: 'Everything in Free', ok: true },
      { text: 'Unlimited applications', ok: true },
      { text: 'See every employer’s name', ok: true },
      { text: 'All apply links & contact emails', ok: true },
      { text: 'Keep your CV file on your profile', ok: true },
      { text: 'Job alerts', ok: true },
      { text: 'Rive AI, CV reading and AI CV review, 20 a day each', ok: true },
      { text: 'Priority support', ok: true },
      { text: 'One payment for 1 month, no auto-renew', ok: true },
    ],
  },
  {
    id: 'pro_annual',
    name: 'Pro Annual',
    price: PLAN_PRICE.proAnnual,
    period: '/ year',
    desc: 'All of Pro in one payment for twelve months.',
    cta: 'Get Pro Annual',
    featured: false,
    note: `Save ${ANNUAL_SAVING} a year`,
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
const COMPARE: { label: string; cells: [Cell, Cell, Cell, Cell] }[] = [
  { label: 'Browse, search and filter jobs', cells: [true, true, true, true] },
  { label: 'Save jobs', cells: [true, true, true, true] },
  { label: 'Rive AI: Job Match, CV Builder, Cover Letters, Mock Interview, Interview Prep', cells: ['1 a day each', '20 a day each', '20 a day each', '20 a day each'] },
  { label: 'Rive AI reading your CV', cells: ['3 a day', '20 a day', '20 a day', '20 a day'] },
  { label: 'AI CV review on your profile', cells: ['1 a day', '20 a day', '20 a day', '20 a day'] },
  {
    label: 'Job applications',
    cells: [`${FREE_TRIAL_APPLICATIONS} in your first ${FREE_TRIAL_DAYS} days`, `Up to ${DAY_PASS_APPLICATIONS}`, 'Unlimited', 'Unlimited'],
  },
  { label: 'Apply links and contact emails', cells: [false, true, true, true] },
  { label: 'Keep your CV file on your profile', cells: [false, true, true, true] },
  { label: 'Employer names', cells: [false, false, true, true] },
  { label: 'Job alerts', cells: [false, false, true, true] },
  { label: 'Priority support', cells: [false, false, true, true] },
  { label: 'Billing', cells: ['Free forever', 'One payment, 24 hours', 'One payment, 1 month', 'One payment, 12 months'] },
];

const TRUST = [
  {
    title: 'Secure checkout by Paystack',
    body: 'Pay with a debit or credit card, bank account, bank transfer or USSD. Payments are encrypted and PCI-compliant.',
  },
  {
    title: 'No plan auto-renews',
    body: 'Every plan is a single Paystack payment for a fixed period: 24 hours, 1 month or 12 months. When it ends, buy again from Plans if you want to.',
  },
  {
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
    q: 'How often can I use Rive AI?',
    a: 'On a free account, each tool works once a day: Job Match, CV Builder, Cover Letters, Mock Interview and Interview Prep. Rive AI can read your CV 3 times a day. With a Day Pass or Pro, every limit is 20 a day. The AI CV review on your profile is 1 a day free and 20 a day paid.',
  },
  {
    q: 'What does CV upload do?',
    a: 'Every account can give Rive AI a CV (PDF, Word, photos or pasted text) to read. We do not store that file, and what Rive AI reads stays in your browser. Separately, Day Pass and Pro let you keep your CV file (PDF or Word, up to 4 MB) on your profile, so it is ready whenever you apply. On job pages, a quick-copy panel helps you paste your details into the employer’s form. You always apply on the employer’s own site.',
  },
  {
    q: 'Does Pro renew automatically?',
    a: 'No. Pro Monthly is one payment for 1 month and Pro Annual is one payment for 12 months. Nothing is charged again: when your period ends, you can buy again from Plans. If you still have an older Pro subscription that renews, cancel it from Billing in your profile. You keep access until the end of the period you paid for.',
  },
  {
    q: 'What payment methods does Paystack support?',
    a: 'All major debit and credit cards, bank account, bank transfer and USSD. Fully encrypted and PCI-compliant.',
  },
  {
    q: 'Is there a free trial?',
    a: `Yes. Every new account gets ${FREE_TRIAL_APPLICATIONS} free job applications during its first ${FREE_TRIAL_DAYS} days. After that (or once you’ve used all ${FREE_TRIAL_APPLICATIONS}), upgrade to a paid plan to keep applying. Browsing stays free forever.`,
  },
];

// The return from checkout: syncs the new plan and says how the payment went.
// It is the only part that reads the URL, so the plans themselves stay in the
// page's static HTML.
function PaymentReturn() {
  const searchParams = useSearchParams();
  const { setUser } = useAuthStore();
  const [successPlan, setSuccessPlan] = useState<string | null>(null);
  const paymentUnderReview = searchParams.get('payment_review') === '1';
  const paymentError = searchParams.get('error');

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
          .select(CLIENT_USER_COLS)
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

        const expiryMs = profile.plan_expires_at ? new Date(profile.plan_expires_at).getTime() : null;
        const hasFutureExpiry = expiryMs !== null && expiryMs >= Date.now();

        // Keep polling as long as the DB still says 'free' AND we don't yet
        // have proof of payment via plan_expires_at. Once the verify route
        // OR the webhook lands, one of those two will flip.
        if ((profile.plan ?? 'free') === 'free' && profile.role !== 'admin' && !hasFutureExpiry && plan !== 'free' && attempts < maxAttempts) {
          attempts++;
          setTimeout(syncProfile, 1000);
          return;
        }

        setUser(toClientUser(authUser, profile, optimisticPlan));
      } catch {
        if (attempts < maxAttempts) {
          attempts++;
          setTimeout(syncProfile, 1000);
        }
      }
    }

    syncProfile();
  }, []);

  if (successPlan) {
    return (
      <Container className="py-4 sm:py-6">
        <div role="status" className="flex flex-col gap-4 rounded-lg bg-success-soft p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="min-w-0">
            <p className="text-lg font-bold tracking-[-0.015em] text-ink">Payment successful. Welcome to {successPlan === 'daily' ? 'Day Pass' : successPlan === 'pro_annual' ? 'Pro Annual' : 'Pro'}!</p>
            <p className="mt-0.5 text-base text-ink-2">Your account has been upgraded.</p>
          </div>
          <Link href="/dashboard" className={cn(buttonVariants({ size: 'lg' }), 'w-full sm:w-auto')}>Go to dashboard</Link>
        </div>
      </Container>
    );
  }

  // Charge received but held for review (e.g. Day Pass bought while Pro is active)
  if (paymentUnderReview) {
    return (
      <Container className="py-4 sm:py-6">
        <div role="status" className="rounded-lg bg-warning-soft p-5 sm:p-6">
          <p className="text-lg font-bold tracking-[-0.015em] text-ink">We received your payment and are reviewing it</p>
          <p className="mt-0.5 max-w-[70ch] text-base text-ink-2">Your current plan is unchanged. Our team will apply or refund this payment and email you shortly.</p>
        </div>
      </Container>
    );
  }

  // Paystack sent the person back without a confirmed payment. A bank transfer
  // or USSD payment can still arrive after this, and our own check can fail,
  // so never say "not charged": the webhook adds the plan when it lands.
  if (paymentError) {
    return (
      <Container className="py-4 sm:py-6">
        <div role="alert" className="rounded-lg bg-warning-soft p-5 sm:p-6">
          <p className="text-lg font-bold tracking-[-0.015em] text-ink">
            {paymentError === 'payment_failed' ? 'Your payment didn’t complete' : 'We couldn’t confirm your payment'}
          </p>
          <p className="mt-0.5 max-w-[70ch] text-base text-ink-2">
            If money left your account, please don’t pay again. It can take a few minutes to reach us, and your plan then
            starts by itself. Check <Link href="/profile/billing" className="font-semibold underline underline-offset-4">Billing</Link>, or{' '}
            <Link href="/contact" className="font-semibold underline underline-offset-4">write to us</Link> with the time and amount.
          </p>
        </div>
      </Container>
    );
  }

  return null;
}

function Plans() {
  const { user, isLoggedIn } = useAuthStore();
  const { pay, paying } = usePaystack();
  const tier = user?.plan ?? 'free';

  // Monthly and annual are both 'pro' on the account; only the billing record
  // tells them apart. Until it is known, neither is offered to a Pro member.
  const [billing, setBilling] = useState<string | null>(null);
  useEffect(() => {
    if (tier !== 'pro') return;
    let cancelled = false;
    fetch('/api/profile/billing')
      .then(res => (res.ok ? res.json() : null))
      .then(data => { if (!cancelled) setBilling(data?.subscription?.billing ?? null); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [tier]);

  function isCurrent(planId: PlanId) {
    if (tier !== 'pro') return planId === tier;
    if (planId === 'pro_annual') return billing === 'annually' || billing === null;
    return planId === 'pro' && billing !== 'annually';
  }

  function handleSubscribe(planId: PlanId) {
    if (planId === 'free') { window.location.href = isLoggedIn() ? '/dashboard' : '/register'; return; }
    if (!isLoggedIn()) { window.location.href = `/login?next=/pricing`; return; }
    void pay(planId);
  }

  // Read sign-in state from `user` (the hook value), not isLoggedIn(): during
  // hydration the hook still reports the server's signed-out state, so the
  // first render matches the server HTML. A plan is only marked current for
  // a signed-in member; signed-out visitors always get a working button.
  const signedIn = !!user;

  return (
    // One panel; the 1px gaps over the line colour draw the rules between
    // plans in every layout. From sm the four parts of each plan (name, price,
    // action, features) are subgrid rows, so they line up across the panel.
    <div className="grid gap-px overflow-hidden rounded-xl border border-line bg-line shadow-raised sm:grid-cols-2 xl:grid-cols-4">
      {PLANS.map(plan => {
        const isActive = paying === plan.id;
        const planIsCurrent = signedIn && isCurrent(plan.id);
        // The same rule checkout applies: a plan can only move up while it runs.
        const included = signedIn && !planIsCurrent && plan.id !== 'free'
          && !canPurchase({ tier, billing }, plan.id).ok;
        const label = isActive
          ? 'Opening Paystack…'
          : planIsCurrent ? 'Current plan'
          : included ? 'Included in your plan'
          : plan.id === 'free' && signedIn ? 'Go to dashboard'   // the free action opens the dashboard for paid members
          : plan.cta;
        return (
          <PlanColumn
            key={plan.id}
            plan={plan}
            label={label}
            current={planIsCurrent}
            processing={isActive}
            disabled={paying !== null || planIsCurrent || included}
            onSelect={() => handleSubscribe(plan.id)}
          />
        );
      })}
    </div>
  );
}

function PlanColumn({ plan, label, current, processing, disabled, onSelect }: {
  plan: Plan; label: string; current: boolean; processing: boolean; disabled: boolean; onSelect: () => void;
}) {
  const { featured } = plan;
  const [open, setOpen] = useState(false);
  const listId = `plan-${plan.id}-features`;
  return (
    <section
      aria-labelledby={`plan-${plan.id}`}
      className={cn(
        'grid grid-cols-[1fr_auto] gap-x-4 p-5 sm:row-span-4 sm:grid-cols-1 sm:grid-rows-subgrid sm:gap-y-0 sm:p-6',
        featured ? 'bg-navy text-white dark:bg-[#1a3468]' : 'bg-surface text-ink',
      )}
    >
      <div>
        <h2 id={`plan-${plan.id}`} className="text-lg font-bold tracking-[-0.015em]">{plan.name}</h2>
        {plan.note && <p className={cn('text-sm font-semibold', featured ? 'text-brand-300' : 'text-success-ink')}>{plan.note}</p>}
      </div>

      <div className="text-right sm:pt-4 sm:text-left">
        <p>
          <b className="tabular text-2xl font-extrabold tracking-[-0.03em] sm:text-3xl">{plan.price}</b>{' '}
          <span className={cn('whitespace-nowrap text-sm', featured ? 'text-white/75' : 'text-ink-3')}>{plan.period}</span>
        </p>
        {plan.id === 'pro_annual' && (
          // Per-month framing for the annual plan, derived from
          // PLAN_AMOUNTS_KOBO. Kept as a guarded regression check in
          // tests/e2e/pricing.spec.ts (render it exactly once).
          <p className="text-sm text-ink-3">= {ANNUAL_PER_MONTH}/mo</p>
        )}
      </div>

      <div className="col-span-full flex flex-col pt-2 sm:pt-4">
        <p className={cn('text-pretty text-base leading-relaxed', featured ? 'text-white/85' : 'text-ink-3')}>{plan.desc}</p>
        <div className="mt-auto pt-4 sm:pt-6">
          <Button
            size="lg"
            block
            variant={featured ? 'primary' : 'secondary'}
            loading={processing}
            disabled={disabled}
            onClick={onSelect}
            className={cn(featured && 'focus-visible:ring-white focus-visible:ring-offset-navy')}
          >
            {current && !processing && <Check className="h-4 w-4" aria-hidden="true" />}
            {label}
          </Button>
        </div>
      </div>

      {/* Phones fold the list away, so all four prices fit in a screen or two. */}
      <div className="col-span-full sm:pt-6">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen(!open)}
          className={cn(
            '-mb-2 mt-1.5 flex min-h-11 w-full items-center justify-between gap-3 rounded-sm text-base font-semibold focus-visible:outline-none focus-visible:ring-2 sm:hidden',
            featured ? 'text-white focus-visible:ring-white' : 'text-ink-2 focus-visible:ring-primary',
          )}
        >
          <span>What’s included<span className="sr-only"> in {plan.name}</span></span>
          <ChevronDown className={cn('h-5 w-5 transition-transform duration-200 motion-reduce:transition-none', open && 'rotate-180', featured ? 'text-white/75' : 'text-ink-4')} aria-hidden="true" />
        </button>
        <ul id={listId} className={cn('space-y-2.5 pb-2 pt-3 text-base leading-snug sm:block sm:p-0', !open && 'hidden')}>
          {plan.features.map(f => (
            <li key={f.text} className={cn('flex items-start gap-2.5', !f.ok && (featured ? 'text-white/70' : 'text-ink-3'))}>
              {f.ok
                ? <Check className={cn('mt-px h-[18px] w-[18px] shrink-0', featured ? 'text-brand-300' : 'text-primary-ink')} strokeWidth={2.5} aria-hidden="true" />
                : <Minus className="mt-px h-[18px] w-[18px] shrink-0 opacity-60" aria-hidden="true" />}
              <span>
                {!f.ok && <span className="sr-only">Not included: </span>}
                {f.text}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function CompareCell({ value }: { value: Cell }) {
  if (value === true) {
    return <><Check className="h-5 w-5 text-primary-ink" strokeWidth={2.5} aria-hidden="true" /><span className="sr-only">Included</span></>;
  }
  if (value === false) {
    return <><Minus className="h-5 w-5 text-ink-5" aria-hidden="true" /><span className="sr-only">Not included</span></>;
  }
  return <span className="font-medium text-ink">{value}</span>;
}

const sectionTitle = 'text-display-3 font-extrabold text-ink sm:text-display-2';
const textLink = 'font-semibold text-primary-ink underline decoration-primary/30 decoration-2 underline-offset-4 hover:decoration-primary';

export default function PricingPage() {
  return (
    <>
      <Suspense fallback={null}><PaymentReturn /></Suspense>

      {/* The plans sit on the bottom edge of the photo. */}
      <div className="relative overflow-hidden bg-navy">
        <Image
          src={glassFins}
          alt=""
          fill
          loading="eager"
          fetchPriority="high"
          placeholder="blur"
          sizes="(min-width: 640px) 100vw, 160vw"
          className="object-cover object-[60%_50%]"
        />
        <span
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(to_top,rgb(10_20_40/0.94),rgb(10_20_40/0.74)_45%,rgb(10_20_40/0.12))] lg:bg-[linear-gradient(to_right,rgb(10_20_40/0.94),rgb(10_20_40/0.76)_42%,rgb(10_20_40/0.1)_82%)]"
        />
        <Container className="relative pb-[72px] pt-24 text-white sm:pb-28 sm:pt-28 lg:pb-56">
          <h1 className="max-w-[14ch] text-balance text-display-2 font-extrabold lg:text-display-1">Plans for every job seeker</h1>
          <p className="mt-3 max-w-[46ch] text-pretty text-md leading-relaxed text-white/90 sm:mt-4 sm:text-lg">
            Browse free forever and get {FREE_TRIAL_APPLICATIONS} free applications in your first {FREE_TRIAL_DAYS} days.
            Upgrade for apply links and contact emails from just {PLAN_PRICE.dayPass}.
          </p>
        </Container>
      </div>

      <Container className="relative -mt-11 sm:-mt-14 lg:-mt-40">
        <Plans />
        <p className="mt-4 text-sm text-ink-3">All prices are in Nigerian naira (NGN).</p>

        <ul className="mt-8 grid border-t border-line sm:mt-14 sm:grid-cols-3 sm:gap-10 sm:pt-7">
          {TRUST.map(({ title, body }) => (
            <li key={title} className="border-b border-line py-4 sm:border-0 sm:py-0">
              <p className="text-md font-bold tracking-[-0.015em] text-ink">{title}</p>
              <p className="mt-1 text-pretty text-base leading-relaxed text-ink-3">{body}</p>
            </li>
          ))}
        </ul>
      </Container>

      <section aria-labelledby="compare-heading" className="pt-14 sm:pt-24">
        <Container>
          <h2 id="compare-heading" className={sectionTitle}>Compare plans</h2>
          {/* On phones each feature's name sits above its four values, so the
              table never needs sideways scrolling. The roles keep it a table
              for assistive tech once its rows are laid out as grids. */}
          <table role="table" className="mt-4 block w-full text-left text-sm sm:mt-8 sm:table sm:text-base">
            <caption className="sr-only">Features included in each plan</caption>
            <thead role="rowgroup" className="sticky top-[68px] z-10 block bg-canvas sm:table-header-group">
              <tr role="row" className="grid grid-cols-4 gap-x-2 sm:table-row">
                <th role="columnheader" scope="col" className="sr-only sm:not-sr-only sm:w-[28%] sm:border-b sm:border-line-strong sm:py-4 sm:text-base sm:font-medium sm:text-ink-3">Feature</th>
                {PLANS.map(p => (
                  <th
                    key={p.id}
                    role="columnheader"
                    scope="col"
                    className={cn('border-b border-line-strong py-3 align-bottom font-bold leading-tight tracking-[-0.01em] sm:py-4 sm:pl-4 sm:text-md', p.featured ? 'text-primary-ink' : 'text-ink')}
                  >
                    {p.name}
                    <span className="tabular mt-0.5 hidden text-sm font-medium tracking-normal text-ink-3 sm:block">{p.price} {p.period}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody role="rowgroup" className="block sm:table-row-group">
              {COMPARE.map(row => (
                <tr key={row.label} role="row" className="grid grid-cols-4 gap-x-2 border-b border-line pb-3.5 sm:table-row sm:border-0 sm:p-0">
                  <th role="rowheader" scope="row" className="col-span-4 pb-1.5 pt-3.5 text-base font-semibold text-ink sm:border-b sm:border-line sm:py-4 sm:font-medium sm:text-ink-2">
                    {row.label}
                  </th>
                  {row.cells.map((cell, i) => (
                    <td key={PLANS[i].id} role="cell" className="leading-snug sm:border-b sm:border-line sm:py-4 sm:pl-4">
                      <CompareCell value={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Container>
      </section>

      <section aria-labelledby="pricing-faq-heading" className="py-14 sm:py-24">
        <Container className="grid gap-6 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
          <div>
            <h2 id="pricing-faq-heading" className={sectionTitle}>Common questions</h2>
            <p className="mt-3 text-base leading-relaxed text-ink-3">
              More answers in the <Link href="/faq" className={textLink}>full FAQ</Link>, or <Link href="/contact" className={textLink}>contact us</Link>.
            </p>
          </div>
          <div className="divide-y divide-line border-y border-line">
            {FAQS.map(faq => (
              <details key={faq.q} className="group">
                <summary className="flex min-h-[60px] cursor-pointer list-none items-center justify-between gap-5 rounded-sm py-3.5 text-left text-base font-semibold leading-snug tracking-[-0.01em] text-ink marker:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:min-h-[72px] sm:text-md [&::-webkit-details-marker]:hidden">
                  {faq.q}
                  <Plus className="h-5 w-5 shrink-0 text-ink-4 transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none" aria-hidden="true" />
                </summary>
                <p className="max-w-2xl pb-6 pr-8 text-base leading-relaxed text-ink-3">{faq.a}</p>
              </details>
            ))}
          </div>
        </Container>
      </section>
    </>
  );
}
