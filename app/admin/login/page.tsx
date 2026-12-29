import type { Metadata } from 'next';
import { Suspense } from 'react';
import AdminLoginForm from './form';

// The operators' sign-in. It sits inside /admin, so middleware answers 404 here
// to anyone who has not opened the private ADMIN_PORTAL_SLUG link.
export const metadata: Metadata = {
  title: 'Sign in',
  robots: { index: false, follow: false },
};

export default function AdminLoginPage() {
  return (
    <Suspense fallback={null}>
      <AdminLoginForm />
    </Suspense>
  );
}
