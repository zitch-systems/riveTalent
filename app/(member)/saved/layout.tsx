import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Saved jobs',
  description: 'Jobs you have saved.',
  robots: { index: false, follow: false },
};

export default function SavedLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
