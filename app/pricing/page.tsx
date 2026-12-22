'use client';
import { AvailabilityNotice } from '@/components/ui/AvailabilityNotice';
// app/pricing/page.tsx
import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Check, X, Zap, Clock, Calendar, PartyPopper } from 'lucide-react';
import { useAuthStore } from '@/lib/store';
import { usePaystack } from '@/hooks/usePaystack';
import { createClient, getAuthedUserSafe } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { resolveRole } from '@/lib/auth/redirect';
import { resolvePlan } from '@/lib/auth/plan';

const PLANS = [
  {
    id: 'free' as const,
    name: 'Free',
    price: '₦0',
    period: 'forever',
    originalPrice: null,
    save: null,
    icon: null,
    desc: 'Browse jobs and apply free for your first week.',
    cta: 'Start Free',
    popular: false,
    features: [
      { text: 'Browse the full remote jobs directory', ok: true },
      { text: '3 free applications in your first week', ok: true },
      { text: 'Basic search & filters', ok: true },
      { text: 'Save jobs you like', ok: true },
      { text: 'Employer profiles', ok: false },
      { text: 'CV upload & auto-apply', ok: false },
      { text: 'Application tracker', ok: false },
      { text: 'Job alerts & notifications', ok: false },
    ],
  },
  {
    id: 'daily' as const,
    name: 'Day Pass',
    price: '₦500',
    period: '/ 24 hours',
    originalPrice: '₦2,000',
    save: '75%',
    icon: <Clock className="w-4 h-4" />,
    desc: 'Apply to up to 10 jobs in 24 hours with a one-off payment.',
    cta: 'Get Day Pass',
    popular: false,
    features: [
      { text: 'Everything in Free', ok: true },
      { text: 'Up to 10 job applications', ok: true },
      { text: 'All apply links & contact emails', ok: true },
      { text: 'CV upload & auto-apply', ok: true },
      { text: 'Full application tracker', ok: true },
      { text: 'Employer profiles', ok: false },
      { text: 'Ongoing job alerts', ok: false },
      { text: 'Priority support', ok: false },
      { text: 'Renews automatically', ok: false },
    ],
  },
  {
    id: 'pro' as const,
    name: 'Pro Monthly',
    price: '₦2,999',
    period: '/ month',
    originalPrice: '₦8,999',
    save: '67%',
    icon: <Zap className="w-4 h-4" />,
    desc: 'Everything you need to land your remote job, month after month.',
    cta: 'Get Pro',
    popular: true,
    features: [
      { text: 'Employer profiles', ok: true },
      { text: 'All apply links & contact emails', ok: true },
      { text: 'CV upload & auto-apply', ok: true },
      { text: 'Full application tracker', ok: true },
      { text: 'Ongoing job alerts', ok: true },
      { text: 'Priority support', ok: true },
      { text: 'One-time payment', ok: true },
      { text: 'One month of access', ok: true },
    ],
  },
  {
    id: 'pro_annual' as const,
    name: 'Pro Annual',
    price: '₦29,999',
    period: '/ year',
    originalPrice: '₦89,999',
    save: '67%',
    icon: <Calendar className="w-4 h-4" />,
    desc: 'Best value — save ₦5,989 compared to monthly.',
    cta: 'Get Annual',
    popular: false,
    features: [
      { text: 'Everything in Pro Monthly', ok: true },
      { text: 'Save ₦5,989 per year', ok: true },
      { text: 'Early access to new features', ok: true },
      { text: 'Priority support', ok: true },
      { text: 'One-time payment', ok: true },
      { text: 'One year of access', ok: true },
      { text: 'Dedicated account manager', ok: false },
      { text: 'API access', ok: false },
    ],
  },
];

function PricingContent() {
  const searchParams = useSearchParams();
  const { user, isLoggedIn, setUser } = useAuthStore();
  const { pay } = usePaystack();
  const [activePlan, setActivePlan] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<'checking' | 'confirmed' | 'unknown'>('checking');
  const [billing, setBilling] = useState<{ id: string; period: string } | null>(null);
  const paymentUnderReview = searchParams.get('payment_review') === '1';
  const paymentError = searchParams.has('error');
  const requestedPlan = searchParams.get('plan');
  const returning = searchParams.get('success') === '1' && !paymentUnderReview && !paymentError &&
    (requestedPlan === 'pro' || requestedPlan === 'daily');

  useEffect(() => {
    if (!returning) return;
    // The redirect only starts reconciliation. It cannot grant a plan or
    // serve as proof of payment. Wait for the authenticated profile.
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    let attempts = 0;
    setConfirmation('checking');
    async function sync() {
      attempts++;
      try {
        const client = createClient();
        const { user: authUser, status } = await getAuthedUserSafe(client);
        if (cancelled) return;
        if (status === 'unauthed') {
          setConfirmation('unknown');
          return;
        }
        if (authUser && status === 'ok') {
          const { data: profile, error } = await client.from('profiles')
            .select('name,plan,role,created_at,profile_completion,plan_expires_at,suspended')
            .eq('id', authUser.id).maybeSingle();
          if (cancelled) return;
          if (!error && profile && !profile.suspended) {
            const role = resolveRole({ profileRole: profile.role, email: authUser.email });
            const plan = resolvePlan({ role, dbPlan: profile.plan, planExpiresAt: profile.plan_expires_at });
            if (plan === requestedPlan) {
              setUser({
                id: authUser.id, email: authUser.email ?? '',
                name: profile.name ?? authUser.email?.split('@')[0] ?? '',
                plan, role, joinedAt: profile.created_at ?? new Date().toISOString(),
                profileCompletion: profile.profile_completion ?? 20,
              });
              setConfirmation('confirmed');
              return;
            }
          }
        }
      } catch {
        // Retry a transient profile read without modifying the current plan.
      }
      if (cancelled) return;
      if (attempts < 10) timer = setTimeout(sync, 1000);
      else setConfirmation('unknown');
    }
    void sync();
    return () => { cancelled = true; clearTimeout(timer); };
  }, [returning, requestedPlan, setUser]);

  useEffect(() => {
    if (user?.plan !== 'pro') return;
    let cancelled = false;
    async function loadBilling(id: string) {
      const { data } = await createClient().from('subscriptions').select('billing')
        .eq('user_id', id).maybeSingle();
      if (!cancelled && data?.billing) setBilling({ id, period: data.billing });
    }
    void loadBilling(user.id).catch(() => {});
    return () => { cancelled = true; };
  }, [user?.id, user?.plan, confirmation]);

  const period = billing?.id === user?.id ? billing?.period : null;
  function isCurrent(planId: string) {
    if (!user) return false;
    if (user.plan !== 'pro') return user.plan === planId;
    return planId === (period === 'annually' ? 'pro_annual' : period === 'monthly' ? 'pro' : null);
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

  return (
    <div className="max-w-[1200px] mx-auto px-5 py-9 md:py-16">
      <AvailabilityNotice />
      {returning && (
        <div role="status" className="mb-6 p-5 rounded-xl bg-blue-50 text-blue-950 dark:bg-blue-950 dark:text-blue-100">
          {confirmation === 'confirmed'
            ? <>Your {requestedPlan === 'daily' ? 'Day Pass' : 'Pro plan'} is active. <Link href="/dashboard" className="underline">Open dashboard</Link></>
            : confirmation === 'checking' ? 'Checking your plan…'
            : <>We couldn’t confirm your plan. If you were charged, <Link href="/contact" className="underline">contact support</Link> before trying again.</>}
        </div>
      )}
      {paymentError && (
        <p role="alert" className="mb-6 p-5 rounded-xl bg-amber-50 text-amber-950">
          We couldn’t verify your payment. If you were charged, <Link href="/contact" className="underline">contact support</Link> before paying again.
        </p>
      )}

      {/* Charge received but held for review (e.g. Day Pass bought while Pro is active) */}
      {paymentUnderReview && !paymentError && (
        <div role="status" className="mb-10 p-5 rounded-2xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200">
          <p className="font-bold text-base">Payment review</p>
          <p className="text-sm opacity-80 mt-0.5">Please wait for confirmation before paying again. Contact support if you need help.</p>
        </div>
      )}

      {/* Header */}
      <div className="text-center mb-6">
        <h1 className="font-display font-extrabold text-[30px] leading-tight md:text-5xl text-stone-900 dark:text-stone-100 tracking-tight mb-4">
          Plans for every job seeker
        </h1>
        <p className="text-stone-600 dark:text-stone-300 text-base md:text-lg max-w-xl mx-auto">
          Browse free and use up to 3 applications in your first week. Choose a Day Pass for 24 hours or Pro for ongoing access.
        </p>
      </div>

      {/* Limited-time promo banner — reinforces the struck-through anchor prices below */}
      <div className="flex justify-center mb-9">
        <span className="inline-flex max-w-full items-center justify-center gap-2 px-4 py-1.5 rounded-full bg-amber-100 text-amber-900 text-xs dark:bg-amber-950 dark:text-amber-100 font-bold uppercase tracking-wider text-center">
          <PartyPopper className="w-4 h-4" />
          Limited-time launch promo · save up to 75%
        </span>
      </div>

      {/* Plans grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 mb-16">
        {PLANS.map(plan => {
          const isActive = activePlan === plan.id;
          const planIsCurrent = isCurrent(plan.id);
          const restricted = !!user && (
            (user.plan === 'pro' && (plan.id !== 'pro_annual' || period !== 'monthly')) ||
            (user.plan === 'daily' && plan.id === 'free')
          );
          return (
            <div key={plan.id} id={plan.id} className={cn(
              'card scroll-mt-28 flex flex-col p-6 transition-all duration-200 relative',
              plan.popular && 'border-brand-600 dark:border-brand-500 shadow-md-brand'
            )}>
              {plan.popular && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-4 py-1 bg-brand-700 dark:bg-brand-500 text-white text-xs font-bold rounded-full whitespace-nowrap">
                  Most Popular
                </div>
              )}
              {plan.id === 'pro_annual' && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-4 py-1 bg-amber-500 text-white text-xs font-bold rounded-full whitespace-nowrap">
                  Best Value
                </div>
              )}

              <div className="mb-5">
                <div className="flex items-center gap-2 mb-1">
                  {plan.icon && <span className="text-brand-600 dark:text-brand-400">{plan.icon}</span>}
                  <h2 className="font-display font-bold text-lg text-stone-900 dark:text-stone-100">{plan.name}</h2>
                </div>
                <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">{plan.desc}</p>
              </div>

              <div className="mb-6">
                {plan.originalPrice && (
                  // Promo anchor: the pre-promo "was" price struck through, plus
                  // the discount %, so the live price reads as a deal. Display
                  // only — the actual Paystack charge is unchanged (the real
                  // amounts live in lib/paystack/plans.ts → PLAN_AMOUNTS_KOBO).
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-semibold text-stone-600 dark:text-stone-300 line-through">{plan.originalPrice}</span>
                    {plan.save && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-accent/10 text-accent text-[10px] font-bold uppercase tracking-wider">
                        Save {plan.save}
                      </span>
                    )}
                  </div>
                )}
                <div className="flex items-baseline gap-2 flex-wrap">
                  <span className="font-display font-extrabold text-3xl text-stone-900 dark:text-stone-100">{plan.price}</span>
                </div>
                <p className="text-xs text-stone-600 dark:text-stone-300 mt-0.5">{plan.period}</p>
                {plan.id === 'pro_annual' && (
                  // Per-month framing for the annual plan (₦29,999 / 12 ≈ ₦2,500).
                  // Kept as a guarded regression check in tests/e2e/pricing.spec.ts.
                  <p className="text-xs text-stone-600 dark:text-stone-300 mt-1">
                    <span className="text-amber-800 dark:text-amber-300 font-semibold">= ₦2,500/mo</span>
                  </p>
                )}
              </div>

              <ul className="space-y-2.5 mb-7 flex-1">
                {plan.features.map(f => (
                  <li key={f.text} className={cn('flex items-start gap-2.5 text-sm', f.ok ? 'text-stone-600 dark:text-stone-300' : 'text-stone-500 dark:text-stone-400')}>
                    {f.ok
                      ? <Check className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400 shrink-0 mt-0.5" />
                      : <X className="w-3.5 h-3.5 shrink-0 mt-0.5" />}
                    <span><span className="sr-only">{f.ok ? "Included" : "Excluded"} </span>{f.text}</span>
                  </li>
                ))}
              </ul>

              <button
                onClick={() => handleSubscribe(plan.id)}
                disabled={activePlan !== null || planIsCurrent || restricted || (returning && confirmation === 'checking')}
                className={cn(
                  'w-full py-3 rounded-xl font-bold text-sm transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed',
                  plan.id === 'free'
                    ? 'border border-stone-200 dark:border-[#1e3a5f] text-stone-600 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-[#162033]'
                    : plan.popular
                    ? 'bg-brand-700 dark:bg-brand-500 text-white hover:bg-brand-600 dark:hover:bg-brand-400'
                    : 'border border-brand-600 dark:border-brand-500 text-brand-700 dark:text-brand-400 hover:bg-brand-50 dark:hover:bg-brand-900/20'
                )}
              >
                {isActive
                  ? <span className="flex items-center justify-center gap-2"><span className="inline-block w-4 h-4 border-2 border-current/30 border-t-current rounded-full animate-spin" />Processing…</span>
                  : planIsCurrent ? '✓ Current Plan'
                  : restricted ? 'Plan unavailable'
                  : plan.cta}
              </button>
            </div>
          );
        })}
      </div>

      {/* FAQ */}
      <div className="max-w-2xl mx-auto">
        <h2 className="font-display font-bold text-2xl text-stone-900 dark:text-stone-100 text-center mb-8">Common questions</h2>
        <div className="space-y-4">
          {[
            { q: 'What is the Day Pass?', a: 'A one-time payment of ₦500 covers up to 10 applications in 24 hours. Employer profiles and daily job alerts require Pro.' },
            { q: 'How does auto-apply work?', a: 'Upload your CV once in your profile. For jobs that support it, we pre-fill the application form and submit it with one tap.' },
            { q: 'Does my plan renew automatically?', a: 'No. Checkout is a one-time payment. You can renew when your access ends.' },
            { q: 'What payment methods does Paystack support?', a: 'Paystack shows the available options at checkout, including cards, bank transfer and USSD.' },
            { q: 'Is there a free trial?', a: 'Yes — every new account gets 3 free job applications during its first week. After that (or once you\'ve used all 3), upgrade to a paid plan to keep applying. Browsing stays free forever.' },
          ].map(faq => (
            <div key={faq.q} className="card p-5">
              <h3 className="font-bold text-sm text-stone-900 dark:text-stone-100 mb-2">{faq.q}</h3>
              <p className="text-sm text-stone-500 dark:text-stone-400 leading-relaxed">{faq.a}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function PricingPage() {
  return (
    <Suspense fallback={
      <div className="max-w-6xl mx-auto px-5 py-12 animate-pulse">
        <div className="skeleton h-10 w-64 rounded mx-auto mb-8" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map(i => <div key={i} className="skeleton h-96 rounded-2xl" />)}
        </div>
      </div>
    }>
      <PricingContent />
    </Suspense>
  );
}
