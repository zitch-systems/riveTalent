'use client';
import Link from 'next/link';
import { LockKeyhole, LogIn, RotateCcw, ShieldCheck } from 'lucide-react';
import { modalService } from '@/components/ui/Modal';
import { usePaystack } from '@/hooks/usePaystack';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { PLAN_PRICE, DAY_PASS_APPLICATIONS, ANNUAL_SAVING } from '@/lib/plan-display';
import { Badge, IconBadge } from '@/components/ui/primitives';
import { Button, Spinner, buttonVariants } from '@/components/ui/Button';

interface PaywallModalProps {
  mode: 'login' | 'subscribe';
  /** Why the plans are showing, in the server's words. */
  reason?: string;
  /** Leaves the Day Pass out: another can't be bought while one is running. */
  proOnly?: boolean;
}

// Prices come from the billing config (lib/paystack/plans.ts via
// lib/plan-display.ts), the same amounts checkout charges. Every plan is a
// one-time charge, so nothing here may promise or imply a renewal.
const PLANS = [
  { id: 'daily'      as const, label: 'Day Pass',    price: PLAN_PRICE.dayPass,   sub: `24 hours, up to ${DAY_PASS_APPLICATIONS} applications`, highlight: false },
  { id: 'pro'        as const, label: 'Pro Monthly', price: PLAN_PRICE.pro,       sub: 'per month, unlimited applications',                      highlight: true  },
  { id: 'pro_annual' as const, label: 'Pro Annual',  price: PLAN_PRICE.proAnnual, sub: `per year, save ${ANNUAL_SAVING}`,                          highlight: false },
];

// Ids for the heading and summary. The modal root labels the dialog by the
// first heading in its content (keeping this id), so the wrapper below adds
// no naming of its own: that would announce the title twice.
const TITLE_ID = 'paywall-title';
const DESC_ID = 'paywall-description';

const textLink =
  'rounded-sm font-semibold text-primary-ink underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface';

export function PaywallModal({ mode, reason, proOnly = false }: PaywallModalProps) {
  const isLogin = mode === 'login';
  const { pay, paying } = usePaystack();
  // Only ever rendered in the browser. Logging in or signing up returns here.
  const next = encodeURIComponent(window.location.pathname + window.location.search);

  async function handleGoogleLogin() {
    modalService.close();
    const supabase = createClient();
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback?next=${next}` },
    });
  }

  return (
    <div className="px-6 pb-7 pt-9 text-center sm:px-8 sm:pb-8">
      <IconBadge tone={isLogin ? 'primary' : 'navy'} size="lg" className="mx-auto">
        {isLogin ? <LogIn /> : <LockKeyhole />}
      </IconBadge>
      <h2 id={TITLE_ID} className="mt-5 text-[22px] font-extrabold leading-tight tracking-[-0.02em] text-ink">
        {isLogin ? 'Log in to Apply' : 'Unlock full access'}
      </h2>
      <p id={DESC_ID} className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-ink-3">
        {isLogin
          ? 'Create a free account or log in to view job details and start applying.'
          : reason ?? 'Unlock apply links and contact emails, and keep your CV on file.'}
      </p>

      {isLogin ? (
        <div className="mt-7 flex flex-col gap-3">
          <Button variant="secondary" size="lg" block onClick={handleGoogleLogin} className="gap-3">
            {/* Google's multi-colour mark: brand colours by Google's guidelines. */}
            <svg width="18" height="18" viewBox="0 0 48 48" fill="none" aria-hidden="true">
              <path d="M47.5 24.6c0-1.6-.1-3.2-.4-4.7H24v8.9h13.2c-.6 3-2.3 5.5-4.9 7.2v6h7.9c4.6-4.2 7.3-10.5 7.3-17.4z" fill="#4285F4"/>
              <path d="M24 48c6.5 0 12-2.1 16-5.8l-7.9-6c-2.2 1.5-5 2.3-8.1 2.3-6.2 0-11.5-4.2-13.4-9.9H2.5v6.2C6.5 42.6 14.7 48 24 48z" fill="#34A853"/>
              <path d="M10.6 28.6A14.8 14.8 0 0 1 9.8 24c0-1.6.3-3.2.8-4.6v-6.2H2.5A24 24 0 0 0 0 24c0 3.9.9 7.5 2.5 10.8l8.1-6.2z" fill="#FBBC05"/>
              <path d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.8-6.8C35.9 2.3 30.4 0 24 0 14.7 0 6.5 5.4 2.5 13.2l8.1 6.2C12.5 13.7 17.8 9.5 24 9.5z" fill="#EA4335"/>
            </svg>
            Continue with Google
          </Button>

          <div className="flex items-center gap-3">
            <span className="h-px flex-1 bg-line" aria-hidden="true" />
            <span className="text-xs font-medium text-ink-4">or</span>
            <span className="h-px flex-1 bg-line" aria-hidden="true" />
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Link href={`/login?next=${next}`} onClick={() => modalService.close()}
              className={cn(buttonVariants({ variant: 'secondary', size: 'lg' }), 'sm:flex-1 focus-visible:ring-offset-surface')}>
              Log in
            </Link>
            <Link href={`/register?next=${next}`} onClick={() => modalService.close()}
              className={cn(buttonVariants({ variant: 'primary', size: 'lg' }), 'sm:flex-1 focus-visible:ring-offset-surface')}>
              Create free account
            </Link>
          </div>
        </div>
      ) : (
        <>
          <ul className="mt-7 space-y-2.5 text-left">
            {PLANS.filter(p => !(proOnly && p.id === 'daily')).map(p => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => void pay(p.id)}
                  disabled={paying !== null}
                  aria-busy={paying === p.id}
                  className={cn(
                    'flex w-full items-center justify-between gap-4 rounded-lg border px-4 py-3.5 text-left',
                    'transition-[border-color,background-color,box-shadow,transform] duration-150 hover:-translate-y-px motion-reduce:transition-none motion-reduce:hover:translate-y-0',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
                    'disabled:pointer-events-none',
                    paying !== null && paying !== p.id && 'opacity-60',
                    p.highlight
                      ? 'border-primary bg-primary-soft shadow-card'
                      : 'border-line bg-surface hover:border-line-strong hover:bg-surface-2',
                  )}
                >
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-[15px] font-bold text-ink">{p.label}</span>
                      {p.highlight && <Badge tone="primary" className="bg-primary text-white">Recommended</Badge>}
                    </span>
                    <span className="mt-0.5 block text-[13px] text-ink-3">{paying === p.id ? 'Opening Paystack…' : p.sub}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2.5 text-right">
                    {paying === p.id && <Spinner className="text-primary" />}
                    <span className={cn('text-lg font-extrabold tracking-[-0.02em] tabular', p.highlight ? 'text-primary-ink' : 'text-ink')}>
                      {p.price}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <div className="mt-4 flex flex-col items-center text-sm">
            <Link href="/pricing" onClick={() => modalService.close()}
              className={cn(textLink, 'inline-flex min-h-11 items-center gap-1.5 px-1')}>
              See full plan comparison
            </Link>
            {/* Subscribe mode only opens for signed-in users (JobCard, JobActionsCard). */}
            <p className="flex flex-wrap items-center justify-center gap-x-1 text-ink-3">
              Already paid?
              <Link href="/profile/billing" onClick={() => modalService.close()} className={cn(textLink, 'inline-flex min-h-11 items-center px-1')}>Check your plan</Link>
            </p>
          </div>

          <p className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 border-t border-line pt-4 text-[13px] text-ink-3">
            <span className="inline-flex items-center gap-1.5">
              <RotateCcw className="h-3.5 w-3.5 text-ink-4" aria-hidden="true" /> No auto-renew
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-ink-4" aria-hidden="true" /> Secure via Paystack
            </span>
          </p>
        </>
      )}
    </div>
  );
}
