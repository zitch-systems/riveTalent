// Who wrote it, when, and how long it takes to read. Shared by blog posts and
// guides. The author links to the About page's editorial section.
import type { ReactNode } from 'react';
import { LogoMark } from '@/components/brand/Logo';
import { cn } from '@/lib/utils';

export function Byline({ author, children, className }: { author: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-center gap-3 text-sm text-ink-3', className)}>
      <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-navy dark:bg-surface-3">
        <LogoMark tone="dark" title="" className="h-[13px]" />
      </span>
      <div className="min-w-0">
        <p>
          By{' '}
          <a href="/about#editorial" className="font-semibold text-ink underline-offset-4 hover:text-primary-ink hover:underline">{author}</a>
        </p>
        <p className="mt-0.5 flex flex-wrap gap-x-4 gap-y-0.5">{children}</p>
      </div>
    </div>
  );
}
