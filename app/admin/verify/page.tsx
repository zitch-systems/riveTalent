import type { Metadata } from 'next';
import { Suspense } from 'react';
import TwoFactorPage from './verify';

// Admin email one-time code. Inside /admin, so it is as hidden as the rest of
// the admin area (404 without the private ADMIN_PORTAL_SLUG link).
export const metadata: Metadata = {
  title: 'Two-step check',
  robots: { index: false, follow: false },
};

export default function AdminVerifyPage() {
  return (
    <Suspense fallback={null}>
      <TwoFactorPage />
    </Suspense>
  );
}
