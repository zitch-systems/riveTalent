// app/forgot-password/page.tsx — Server shell + ForgotPasswordForm island.
// Page was 'use client' over the whole tree even though only the form
// needs interactivity.
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, KeyRound } from 'lucide-react';
import { ForgotPasswordForm } from '@/components/auth/ForgotPasswordForm';
import { AuthCardLayout } from '@/components/auth/AuthShell';

export const metadata: Metadata = {
  title: 'Reset your password',
  description: 'Forgot your RiveTalent AI password? Enter your email and we will send a reset link.',
  alternates: { canonical: 'https://www.rivetalent.com/forgot-password' },
  robots: { index: false, follow: false }, // password-reset isn't indexable
};

export default function ForgotPasswordPage() {
  return (
    <AuthCardLayout
      icon={<KeyRound />}
      title="Reset your password"
      description={<>Enter your email and we&rsquo;ll send a reset link</>}
      footer={
        <Link href="/login" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary-ink underline-offset-4 hover:underline">
          <ArrowLeft className="h-4 w-4" />
          Back to login
        </Link>
      }
    >
      <ForgotPasswordForm />
    </AuthCardLayout>
  );
}
