// Section band for marketing and content pages. "surface" alternates with the
// canvas the same way the landing page sections do. Server-safe.
import type { ReactNode } from 'react';
import { Container } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';

export function MarketingSection({
  id,
  tone = 'canvas',
  size = 'default',
  className,
  containerClassName,
  children,
  'aria-labelledby': labelledBy,
}: {
  id?: string;
  tone?: 'canvas' | 'surface';
  size?: 'narrow' | 'default' | 'wide';
  className?: string;
  containerClassName?: string;
  children: ReactNode;
  'aria-labelledby'?: string;
}) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={cn(
        'py-16 sm:py-24',
        tone === 'surface' && 'border-y border-line bg-surface dark:border-transparent dark:bg-night-900',
        id && 'scroll-mt-24',
        className,
      )}
    >
      <Container size={size} className={containerClassName}>{children}</Container>
    </section>
  );
}
