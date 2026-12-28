// Display values for plan prices and trial terms. Everything derives from the
// billing config (lib/paystack/plans.ts) and the free-trial rules
// (lib/auth/free-trial.ts), so marketing copy can't drift from what checkout
// charges or what the server allows. Safe for client and server components.
import { PLAN_AMOUNTS_KOBO } from '@/lib/paystack/plans';
import { FREE_TRIAL_APPLICATIONS, FREE_TRIAL_DAYS } from '@/lib/auth/free-trial';

export { FREE_TRIAL_APPLICATIONS, FREE_TRIAL_DAYS };

/** "₦2,999", or "₦299.90" when there are kobo to show. */
export function formatNaira(kobo: number): string {
  return `₦${(kobo / 100).toLocaleString('en-NG', { minimumFractionDigits: kobo % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
}

export const PLAN_PRICE = {
  dayPass: formatNaira(PLAN_AMOUNTS_KOBO.daily),
  pro: formatNaira(PLAN_AMOUNTS_KOBO.pro),
  proAnnual: formatNaira(PLAN_AMOUNTS_KOBO.pro_annual),
} as const;

/** Applications allowed per Day Pass; enforced in app/api/applications/route.ts. */
export const DAY_PASS_APPLICATIONS = 10;

/** Pro Annual against twelve months of Pro Monthly, e.g. "₦5,989". */
export const ANNUAL_SAVING = formatNaira(PLAN_AMOUNTS_KOBO.pro * 12 - PLAN_AMOUNTS_KOBO.pro_annual);

/** Pro Annual's price per month, rounded to the naira, e.g. "₦2,500". */
export const ANNUAL_PER_MONTH = formatNaira(Math.round(PLAN_AMOUNTS_KOBO.pro_annual / 1200) * 100);
