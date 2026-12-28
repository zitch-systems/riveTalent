// Shared layout for full-page system states (404, error boundary): a ring-
// motif illustration, a clear title, one sentence of help and the actions.
// Server-safe (no hooks), so app/not-found.tsx (server) and app/error.tsx
// (client) both use it. See docs/RIVETALENT_DESIGN_SYSTEM.md, sections 9 and 13.
import type { ReactNode } from 'react';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input, Label } from '@/components/ui/Field';
import { Container, Eyebrow } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';

export function StatusScreen({ art, eyebrow, title, titleId, description, actions, children, className }: {
  art?: ReactNode;
  eyebrow?: ReactNode;
  title: ReactNode;
  /** Gives the h1 this id and makes it focusable (tabIndex -1), so a boundary can move focus to it. */
  titleId?: string;
  description?: ReactNode;
  /** Buttons; they stack full width on phones and sit in a row from 640px. */
  actions?: ReactNode;
  /** Secondary content under the actions (helpful links, a support note). */
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('relative isolate overflow-hidden', className)}>
      {/* Backdrop: the landing hero's mist wash, blueprint grid and a soft glow */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-gradient-to-b from-mist via-canvas to-canvas dark:from-night-900 dark:via-canvas" />
        <div className="absolute inset-0 bg-grid mask-radial opacity-60 dark:opacity-40" />
        <div className="absolute left-1/2 top-0 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/3 rounded-full bg-brand-400/20 blur-[110px] dark:bg-brand-600/15" />
      </div>

      <Container size="narrow" className="flex min-h-[72dvh] flex-col items-center justify-center py-14 text-center sm:py-20">
        {art && (
          <div className="relative">
            {/* Concentric ring motif, echoing the hero visual */}
            <svg viewBox="0 0 240 240" aria-hidden="true" focusable="false" fill="none"
              className="absolute left-1/2 top-1/2 h-[220px] w-[220px] -translate-x-1/2 -translate-y-1/2 text-primary/15 dark:text-primary/25 sm:h-[240px] sm:w-[240px]">
              <circle cx="120" cy="120" r="117" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2 8" />
              <circle cx="120" cy="120" r="88" stroke="currentColor" strokeWidth="1.5" />
            </svg>
            <div className="relative animate-slide-up motion-reduce:animate-none">{art}</div>
          </div>
        )}

        {eyebrow && <Eyebrow className={art ? 'mt-12' : undefined}>{eyebrow}</Eyebrow>}

        <h1
          id={titleId}
          tabIndex={titleId ? -1 : undefined}
          className={cn('max-w-2xl text-display-3 font-extrabold text-ink', eyebrow ? 'mt-4' : art ? 'mt-12' : undefined)}
        >
          {title}
        </h1>

        {description && (
          <p className="mt-4 max-w-xl text-fluid-lead text-ink-3">{description}</p>
        )}

        {actions && (
          <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:justify-center">
            {actions}
          </div>
        )}

        {children}
      </Container>
    </div>
  );
}

/**
 * Job search for system states (404, a role that is gone). A plain GET form
 * to /jobs?q=…, so it works without JavaScript; the jobs page reads `q`.
 * `id` names the input (and its label) and must be unique on the page.
 */
export function StatusJobSearch({ id, label = 'Search remote jobs', className }: {
  id: string;
  label?: ReactNode;
  className?: string;
}) {
  return (
    <form action="/jobs" method="get" role="search" aria-labelledby={`${id}-label`} className={cn('w-full max-w-lg text-left', className)}>
      <Label id={`${id}-label`} htmlFor={id}>{label}</Label>
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-4" aria-hidden="true" />
          <Input id={id} name="q" type="search" enterKeyHint="search" placeholder="Job title, skill or company" className="h-12 pl-10" />
        </div>
        <Button type="submit" size="lg">Search jobs</Button>
      </div>
    </form>
  );
}
