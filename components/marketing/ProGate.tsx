// Locked-content panel for Pro-only pages (the employer directory and
// employer profiles). Purely presentational: the plan check stays in the
// page. The tiles behind the card are decorative placeholders, not data.
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowRight, Lock } from 'lucide-react';
import { Container, IconBadge, Badge } from '@/components/ui/primitives';
import { buttonVariants } from '@/components/ui/Button';
import { HeroBackdrop } from './MarketingHero';

export function ProGate({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <section className="relative isolate overflow-hidden">
      <HeroBackdrop />
      <Container className="relative py-16 sm:py-24">
        {/* Decorative directory preview */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-5 top-10 grid grid-cols-2 gap-3 opacity-60 blur-[2px] sm:inset-x-6 sm:grid-cols-3 lg:inset-x-8 lg:grid-cols-4 mask-fade-b">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 rounded-lg border border-line bg-surface p-4 shadow-xs">
              <span className="h-10 w-10 shrink-0 rounded-[11px] bg-surface-3" />
              <span className="flex-1 space-y-2">
                <span className="block h-2.5 w-3/4 rounded-full bg-surface-3" />
                <span className="block h-2 w-1/2 rounded-full bg-surface-2" />
              </span>
            </div>
          ))}
        </div>

        <div className="relative mx-auto max-w-lg rounded-xl border border-line bg-surface/95 p-7 text-center shadow-float backdrop-blur sm:p-10">
          <div className="flex flex-col items-center gap-4">
            <IconBadge tone="navy" size="lg" className="h-14 w-14 rounded-2xl"><Lock /></IconBadge>
            <Badge tone="primary">Pro</Badge>
          </div>
          <h1 className="mt-3 text-display-3 font-extrabold text-ink">{title}</h1>
          <p className="mx-auto mt-3 max-w-sm text-[15px] leading-relaxed text-ink-3">{children}</p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/pricing" className={buttonVariants({ variant: 'primary', size: 'lg' })}>
              View Pro plans <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link href="/jobs" className={buttonVariants({ variant: 'ghost', size: 'lg' })}>
              Browse jobs
            </Link>
          </div>
        </div>
      </Container>
    </section>
  );
}
