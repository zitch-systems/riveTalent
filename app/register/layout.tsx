import type { Metadata } from 'next';

// /register is a client component so it can't export metadata itself — this
// server layout supplies the title and robots directive (same pattern as /pricing).
// Auth/utility pages are deliberately noindex: they're excluded from the
// sitemap for exactly that reason (see the note in lib/sitemap.ts), but
// without this they inherited the root layout's index:true default.
export const metadata: Metadata = {
  title: 'Create a free account',
  robots: { index: false, follow: false },
};

export default function RegisterLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
