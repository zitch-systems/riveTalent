// app/reset-password/page.tsx — Server shell + ResetPasswordForm island.
// Was 'use client' over the whole tree (including the static logo +
// heading) with a Suspense fallback that never fired because there's
// no useSearchParams call in the children.
import type { Metadata } from 'next';
import { ResetPasswordForm } from '@/components/auth/ResetPasswordForm';
import { AuthScreen, BackToLogin } from '@/components/auth/AuthShell';

export const metadata: Metadata = {
  title: 'Set new password | RiveTalent AI',
  description: 'Set a new password for your RiveTalent AI account.',
  alternates: { canonical: 'https://www.rivetalent.com/reset-password' },
  robots: { index: false, follow: false }, // password-reset isn't indexable
};

export default function ResetPasswordPage() {
  return (
    <AuthScreen title="Set new password" lead={<p>Choose a strong password for your account.</p>}>
      <ResetPasswordForm />
      <BackToLogin />
    </AuthScreen>
  );
}
