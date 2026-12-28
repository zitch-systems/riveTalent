// Frame for the sign-in and sign-up screens. From md up the form sits in a
// split card beside an honest navy brand panel (photo under a navy scrim, the
// logo, three true value points). Below md the form stands alone on the
// canvas. The site header renders above this, so there is no brand bar here.
//
// No hooks: safe in server and client components.
import type { ReactNode } from 'react';
import Image, { type StaticImageData } from 'next/image';
import { FileText, Search, Wallet, type LucideIcon } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { Container, Eyebrow, IconBadge } from '@/components/ui/primitives';
import { PLAN_PRICE } from '@/lib/plan-display';
import { cn } from '@/lib/utils';

// Every point is a plain fact about the product: browsing is free, the career
// tools exist for every account, and paid plans are optional on top of the free
// trial (lib/auth/free-trial.ts) and can be bought at any time. The cheapest
// plan comes from the billing config (lib/paystack/plans.ts via
// lib/plan-display.ts).
const VALUE_POINTS: { icon: LucideIcon; text: string }[] = [
  { icon: Search, text: 'Browse remote jobs free, no card needed' },
  { icon: FileText, text: 'Career tools to tailor your CV and cover letters' },
  { icon: Wallet, text: `Paid plans from ${PLAN_PRICE.dayPass} when you need more` },
];

export function AuthBrandPanel({
  image,
  imageClassName,
  eyebrow,
  title,
  description,
  label = 'About RiveTalent AI',
}: {
  image: StaticImageData;
  /** object-position for the photo, e.g. "object-[50%_30%]". */
  imageClassName?: string;
  eyebrow: ReactNode;
  title: ReactNode;
  description: ReactNode;
  label?: string;
}) {
  return (
    <aside
      aria-label={label}
      className="relative isolate hidden min-h-[560px] flex-col justify-between gap-10 overflow-hidden rounded-lg bg-navy p-8 text-white md:order-first md:flex lg:min-h-[620px] lg:p-10 dark:bg-night-950"
    >
      <Image
        src={image}
        alt=""
        fill
        placeholder="blur"
        sizes="(min-width: 1280px) 560px, (min-width: 768px) 45vw, 100vw"
        className={cn('-z-20 object-cover opacity-60', imageClassName)}
      />
      {/* Navy scrim: light at the top so the photo reads, solid behind the copy. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-gradient-to-b from-navy/75 via-navy/25 via-30% to-navy to-70% dark:from-night-950/80 dark:via-night-950/30 dark:to-night-950"
      />

      <Logo tone="dark" className="h-6 self-start" />

      <div className="max-w-[440px]">
        <Eyebrow tone="light">{eyebrow}</Eyebrow>
        <h2 className="mt-4 text-balance text-fluid-h2 font-extrabold text-white">{title}</h2>
        <p className="mt-3 text-[15px] leading-relaxed text-white/80">{description}</p>
        <ul className="mt-7 space-y-3">
          {VALUE_POINTS.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-3 text-[15px] font-medium text-white/90">
              <span
                aria-hidden="true"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-white/10 text-brand-200 ring-1 ring-inset ring-white/15"
              >
                <Icon className="h-[18px] w-[18px]" />
              </span>
              {text}
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}

/**
 * Split layout: `children` is the form column (first in the DOM, so keyboard
 * and screen-reader users reach the form first), `panel` is shown on the left
 * from md up.
 */
export function AuthSplitLayout({ panel, children }: { panel: ReactNode; children: ReactNode }) {
  return (
    <div className="relative isolate">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[420px] bg-grid mask-radial" />
      <Container className="pb-12 pt-8 sm:py-10 lg:py-14">
        <div className="md:grid md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:rounded-xl md:border md:border-line md:bg-surface md:p-2 md:shadow-raised lg:grid-cols-2">
          <div className="flex items-center justify-center md:px-8 md:py-12 lg:px-12">
            {children}
          </div>
          {panel}
        </div>
      </Container>
    </div>
  );
}

/** Centered single-card layout for the password and verification screens. */
export function AuthCardLayout({
  icon,
  title,
  description,
  children,
  footer,
}: {
  icon: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="relative isolate">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[420px] bg-grid mask-radial" />
      <div className="mx-auto flex min-h-[70dvh] w-full max-w-[440px] flex-col justify-center px-5 py-12 sm:py-16">
        <header className="mb-7 flex flex-col items-center text-center">
          <IconBadge tone="primary" size="lg" className="ring-1 ring-inset ring-primary/15">
            {icon}
          </IconBadge>
          <h1 className="mt-5 text-[26px] font-extrabold leading-tight tracking-[-0.025em] text-ink sm:text-[28px]">{title}</h1>
          {description && <p className="mt-2 max-w-sm text-[15px] leading-relaxed text-ink-3">{description}</p>}
        </header>
        {children}
        {footer && <div className="mt-6 flex justify-center">{footer}</div>}
      </div>
    </div>
  );
}
