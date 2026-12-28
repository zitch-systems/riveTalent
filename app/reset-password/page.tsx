// app/reset-password/page.tsx — Server shell + ResetPasswordForm island.
// Was 'use client' over the whole tree (including the static logo +
// heading) with a Suspense fallback that never fired because there's
// no useSearchParams call in the children.
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, LockKeyhole } from 'lucide-react';
import { ResetPasswordForm } from '@/components/auth/ResetPasswordForm';
import { AuthCardLayout } from '@/components/auth/AuthShell';

export const metadata: Metadata = {
  title: 'Set new password | RiveTalent AI',
  description: 'Set a new password for your RiveTalent AI account.',
  alternates: { canonical: 'https://www.rivetalent.com/reset-password' },
  robots: { index: false, follow: false }, // password-reset isn't indexable
};

export default function ResetPasswordPage() {
  return (
    <AuthCardLayout
      icon={<LockKeyhole />}
      title="Set new password"
      description="Choose a strong password for your account"
      footer={
        <Link href="/login" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary-ink underline-offset-4 hover:underline">
          <ArrowLeft className="h-4 w-4" />
          Back to login
        </Link>
      }
    >
      <ResetPasswordForm />
    </AuthCardLayout>
  );
}
