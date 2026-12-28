import type { Metadata } from 'next';

export const metadata: Metadata = {
  // A plain string here would drop the root suffix from the pages below.
  title: { default: 'Profile', template: '%s | RiveTalent AI' },
  description: 'Your details, CV and account settings.',
  robots: { index: false, follow: false },
};

export default function ProfileLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
