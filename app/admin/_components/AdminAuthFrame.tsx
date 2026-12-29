// The bare frame for the admin sign-in and two-factor screens: logo, title and
// a single column. No site header, footer or photo, and no public links.
import type { ReactNode } from 'react';
import { Logo } from '@/components/brand/Logo';

export function AdminAuthFrame({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-canvas px-5 py-12">
      <div className="w-full max-w-[400px]">
        <Logo className="h-7" />
        <h1 className="mt-8 text-[28px] font-extrabold leading-tight tracking-[-0.02em] text-ink">{title}</h1>
        <div className="mt-5">{children}</div>
      </div>
    </div>
  );
}
