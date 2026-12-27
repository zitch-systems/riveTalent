// app/reset-password/page.tsx — Server shell + ResetPasswordForm island.
// Was 'use client' over the whole tree (including the static logo +
// heading) with a Suspense fallback that never fired because there's
// no useSearchParams call in the children.
import type { Metadata } from 'next';
import Link from 'next/link';
import { ResetPasswordForm } from '@/components/auth/ResetPasswordForm';

export const metadata: Metadata = {
  title: 'Set new password | RiveTalent AI',
  description: 'Set a new password for your RiveTalent AI account.',
  alternates: { canonical: 'https://www.rivetalent.com/reset-password' },
  robots: { index: false, follow: false }, // password-reset isn't indexable
};

export default function ResetPasswordPage() {
  return (
    <div className="min-h-[80dvh] flex items-center justify-center px-5 py-12">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2.5 font-display font-bold text-xl text-stone-900 dark:text-stone-100">
            <svg viewBox="0 0 120 120" className="w-8 h-8" fill="none"><rect width="120" height="120" rx="25" fill="#0F1E38"/><g transform="translate(22 34) scale(.65)" fill="none"><path d="M51 69 A32 32 0 1 1 66 52" stroke="#fff" strokeWidth="14"/><path d="M68 11 A32 32 0 1 1 54 28" stroke="#2563EB" strokeWidth="14"/></g></svg>
            RiveTalent AI
          </Link>
          <h1 className="font-display font-extrabold text-2xl text-stone-900 dark:text-stone-100 mt-6 mb-1">Set new password</h1>
          <p className="text-sm text-stone-400 dark:text-stone-500">Choose a strong password for your account</p>
        </div>
        <ResetPasswordForm />
      </div>
    </div>
  );
}
