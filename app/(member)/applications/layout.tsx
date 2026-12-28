import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Applications',
  description: 'The jobs you have applied to.',
  robots: { index: false, follow: false },
};

export default function ApplicationsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
