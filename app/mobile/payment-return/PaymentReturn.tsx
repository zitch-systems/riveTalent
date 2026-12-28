'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Clock, ShieldCheck, Smartphone } from 'lucide-react';
import { AppIcon } from '@/components/brand/Logo';
import { BrandLoader } from '@/components/ui/BrandLoader';
import { buttonVariants } from '@/components/ui/Button';
import { Badge } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';

const APP_RETURN_URL = 'remotejobs44://paystack-return';

// How long the "opening the app" loader shows before the page settles on its
// manual fallback. Visual only: the hand-off below is unchanged.
const OPENING_HINT_MS = 4000;

// This page never reads the query string: plan, amount and reference are not
// trusted here, so none are shown. The app verifies its own saved transaction.
export default function PaymentReturn() {
  const [opening, setOpening] = useState(true);

  useEffect(() => {
    // Keep the button visible if the browser blocks automatic app opening.
    const timer = window.setTimeout(() => window.location.assign(APP_RETURN_URL), 200);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const hint = window.setTimeout(() => setOpening(false), OPENING_HINT_MS);
    return () => window.clearTimeout(hint);
  }, []);

  return (
    <section className="mx-auto flex min-h-dvh w-full max-w-lg flex-col items-center justify-center px-5 pb-[max(3rem,var(--safe-bottom))] pt-[max(3rem,var(--safe-top))] text-center sm:pb-16 sm:pt-16">
      <div className="w-full rounded-xl border border-line bg-surface p-6 shadow-card sm:p-8">
        {/* Fixed-height slot so the swap from loader to icon doesn't shift the card */}
        <div className="flex h-24 items-center justify-center">
          {opening
            ? <BrandLoader size={56} label="Opening the RiveTalent AI app…" className="gap-3" />
            // One turn: this page has no button to pause a loop.
            : <AppIcon className="h-16 w-16 shadow-card [&_path]:[animation-iteration-count:1]" />}
        </div>

        <Badge tone="warning" className="mt-4">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          Verification pending
        </Badge>

        <h1 className="mt-4 text-[26px] font-extrabold leading-tight tracking-[-0.025em] text-ink">
          Return to RiveTalent AI
        </h1>
        <p className="mt-3 text-base leading-relaxed text-ink-2">
          Open the app to check your payment and refresh your access. Your payment is confirmed only after verification.
        </p>

        <a href={APP_RETURN_URL} className={cn(buttonVariants({ size: 'lg', block: true }), 'mt-7 focus-visible:ring-offset-surface')}>
          <Smartphone className="h-4 w-4" aria-hidden="true" />
          Open RiveTalent AI app
        </a>

        <p className="mt-4 text-sm leading-relaxed text-ink-3">
          If the app does not open, close this browser and return to Plans in the app. You can retry verification without starting another payment.
        </p>

        <div className="mt-6 flex flex-col items-center gap-1 border-t border-line pt-4">
          <p className="text-[13px] leading-relaxed text-ink-3">
            <ShieldCheck className="mr-1.5 inline-block h-4 w-4 align-[-3px] text-ink-4" aria-hidden="true" />
            Payments are processed securely by Paystack.
          </p>
          <Link
            href="/contact"
            className="inline-flex min-h-11 items-center rounded-sm px-1 text-sm font-semibold text-primary-ink underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
          >
            Charged but not upgraded? Contact support
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-sm px-1 text-sm font-semibold text-primary-ink underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
          >
            Go to RiveTalent AI website
          </Link>
        </div>
      </div>
    </section>
  );
}
