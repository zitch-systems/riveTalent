import type { Metadata } from 'next';

// /pricing is a client component (interactive plan toggles), so it can't
// export metadata itself — this server layout supplies it. Without it the
// page inherited only the generic root title despite being in sitemap.ts.
export const metadata: Metadata = {
  title: 'Plans & Pricing — From ₦500 Day Pass to Pro',
  description: 'Browse remote jobs free. A ₦500 Day Pass unlocks apply links for 24 hours; Pro adds unlimited applications, employer names and job alerts.',
  alternates: { canonical: 'https://www.rivetalent.com/pricing' },
};

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
