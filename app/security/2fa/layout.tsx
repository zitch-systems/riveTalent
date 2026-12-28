import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Two-step sign-in',
  description: 'Confirm your sign-in with a code sent by email.',
  robots: { index: false, follow: false },
};

export default function TwoFactorLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
