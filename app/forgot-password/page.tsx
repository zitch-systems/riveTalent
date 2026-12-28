// app/forgot-password/page.tsx — Server shell + ForgotPasswordForm island.
// Page was 'use client' over the whole tree even though only the form
// needs interactivity.
import type { Metadata } from 'next';
import { ForgotPasswordForm } from '@/components/auth/ForgotPasswordForm';
import { AuthScreen, BackToLogin } from '@/components/auth/AuthShell';

export const metadata: Metadata = {
  title: 'Reset your password',
  description: 'Forgot your RiveTalent AI password? Enter your email and we will send a reset link.',
  alternates: { canonical: 'https://www.rivetalent.com/forgot-password' },
  robots: { index: false, follow: false }, // password-reset isn't indexable
};

export default function ForgotPasswordPage() {
  return (
    <AuthScreen title="Reset your password" lead={<p>Enter your email and we&rsquo;ll send a reset link.</p>}>
      <ForgotPasswordForm />
      <BackToLogin />
    </AuthScreen>
  );
}
