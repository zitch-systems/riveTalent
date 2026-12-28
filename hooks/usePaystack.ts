// hooks/usePaystack.ts — Client-side Paystack redirect flow
// No react-paystack needed — we use Paystack's hosted payment page
'use client';
import { useEffect, useState } from 'react';
import { useUIStore } from '@/lib/store';
import type { PaymentPlan } from '@/lib/paystack/plans';

/**
 * Opens Paystack's checkout page. `paying` is the plan being opened. It stays
 * set while the browser leaves, so the chosen button looks busy until
 * Paystack appears.
 */
export function usePaystack() {
  const [paying, setPaying] = useState<PaymentPlan | null>(null);
  const toast = useUIStore(s => s.toast);

  // The browser's Back button can restore this page exactly as it was left,
  // busy button included.
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) setPaying(null); };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, []);

  async function pay(plan: PaymentPlan): Promise<void> {
    if (paying) return;
    setPaying(plan);
    let message = 'Checkout didn’t open, and you haven’t been charged. Check your connection and try again.';
    try {
      const res = await fetch('/api/paystack/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan }),
        signal: AbortSignal.timeout(30_000),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.authorizationUrl) {
        window.location.assign(data.authorizationUrl);
        return;
      }
      if (data?.error) message = data.error;
    } catch { /* no connection, or no answer in time */ }
    toast(message, 'error', 6000);
    setPaying(null);
  }

  return { pay, paying };
}
