// Hero band shared by the marketing and content pages (about, for-employers,
// guides, salary guide, blog, compare, legal). It reuses the landing hero
// backdrop (mist wash, blueprint grid, soft brand glow) so every content page
// opens like the home page. Server-safe: no hooks.
import Link from 'next/link';
import Image, { type StaticImageData } from 'next/image';
import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Container } from '@/components/ui/primitives';
import { LogoMark } from '@/components/brand/Logo';
import { cn } from '@/lib/utils';

export function HeroBackdrop({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn('pointer-events-none absolute inset-0 -z-10', className)}>
      <div className="absolute inset-0 bg-gradient-to-b from-mist via-canvas to-canvas dark:from-night-900 dark:via-canvas" />
      <div className="absolute inset-0 bg-grid mask-radial opacity-60 dark:opacity-40" />
      {/* Glows fade out before the band ends, so short heroes get no hard edge. */}
      <div className="absolute inset-0 mask-fade-b">
        <div className="absolute -right-40 -top-48 h-[560px] w-[560px] rounded-full bg-brand-400/25 blur-[130px] dark:bg-brand-600/20" />
        <div className="absolute -left-40 top-40 h-[380px] w-[380px] rounded-full bg-accent-light/20 blur-[120px] dark:bg-accent/10" />
      </div>
    </div>
  );
}

/** Rounded label above a hero title. Shows the brand mark unless an icon is given. */
export function HeroPill({ children, icon, className }: { children: ReactNode; icon?: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex max-w-full items-center gap-2 rounded-full border border-line bg-surface/80 py-1 pl-1 pr-3.5 text-[13px] font-semibold text-ink-2 shadow-xs backdrop-blur', className)}>
      <span
        aria-hidden="true"
        className={cn(
          'grid h-6 w-6 shrink-0 place-items-center rounded-full bg-navy text-white dark:bg-surface-3',
          icon && '[&_svg]:h-3.5 [&_svg]:w-3.5',
        )}
      >
        {icon ?? <LogoMark tone="dark" title="" className="h-[9px]" />}
      </span>
      <span className="min-w-0 truncate">{children}</span>
    </span>
  );
}

export function BackLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        'group inline-flex min-h-[44px] items-center gap-1.5 rounded-md text-sm font-semibold text-ink-3 transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:min-h-[36px]',
        className,
      )}
    >
      <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
      {children}
    </Link>
  );
}

export function MarketingHero({
  pill,
  pillIcon,
  back,
  title,
  lead,
  actions,
  children,
  image,
  imageAlt = '',
  imageClassName,
  align = 'left',
  size = 'lg',
  narrow = false,
  className,
  containerClassName,
}: {
  pill?: ReactNode;
  pillIcon?: ReactNode;
  back?: { href: string; label: ReactNode };
  title: ReactNode;
  lead?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
  /** Optional photo from public/images (static import), shown beside the copy on desktop. */
  image?: StaticImageData;
  imageAlt?: string;
  imageClassName?: string;
  align?: 'left' | 'center';
  /** lg: display-1 title for hub pages. md: display-2 for articles and detail pages. */
  size?: 'lg' | 'md';
  /** Use the narrow (max-w-3xl) column, for articles. */
  narrow?: boolean;
  className?: string;
  /** Extra classes for the inner Container, e.g. a custom max width to line up with the body. */
  containerClassName?: string;
}) {
  const centered = align === 'center' && !image;
  return (
    <section className={cn('relative isolate overflow-hidden', className)}>
      <HeroBackdrop />
      <Container
        size={narrow ? 'narrow' : 'default'}
        className={cn(
          'pb-12 pt-6 sm:pb-16 sm:pt-10 lg:pt-14',
          image && 'grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14 lg:pb-20',
          containerClassName,
        )}
      >
        <div className={cn('min-w-0', centered ? 'mx-auto max-w-3xl text-center' : image ? 'max-w-[640px]' : 'max-w-3xl')}>
          {back && <BackLink href={back.href} className="mb-5 -ml-0.5">{back.label}</BackLink>}
          {pill && (
            <div>
              <HeroPill icon={pillIcon}>{pill}</HeroPill>
            </div>
          )}
          <h1
            className={cn(
              'text-balance font-extrabold text-ink',
              size === 'lg' ? 'text-display-1' : 'text-display-2',
              pill ? 'mt-6' : back ? 'mt-1' : '',
            )}
          >
            {title}
          </h1>
          {lead && (
            <p className={cn('mt-5 text-fluid-lead text-ink-3', centered ? 'mx-auto max-w-2xl' : 'max-w-[600px]')}>{lead}</p>
          )}
          {actions && (
            <div className={cn('mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap', centered && 'sm:justify-center')}>{actions}</div>
          )}
          {children}
        </div>

        {image && (
          <div className="relative mx-auto w-full max-w-[520px] lg:mr-0">
            <svg
              viewBox="0 0 520 520"
              aria-hidden="true"
              className="absolute -inset-[8%] -z-10 hidden h-[116%] w-[116%] text-primary/15 sm:block dark:text-primary/20"
              fill="none"
            >
              <circle cx="260" cy="260" r="250" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2 8" />
              <circle cx="260" cy="260" r="200" stroke="currentColor" strokeWidth="1.5" />
            </svg>
            <div className="relative overflow-hidden rounded-[28px] border border-white/60 bg-mist shadow-float ring-1 ring-navy/5 dark:border-line dark:ring-white/5">
              <Image
                src={image}
                alt={imageAlt}
                placeholder="blur"
                loading="eager"
                sizes="(min-width: 1024px) 480px, (min-width: 640px) 80vw, 92vw"
                className={cn('aspect-[4/3] h-auto w-full object-cover', imageClassName)}
              />
              <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-navy/30 to-transparent" />
            </div>
          </div>
        )}
      </Container>
    </section>
  );
}
