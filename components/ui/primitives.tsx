// Core RiveTalent AI building blocks. Server-safe (no hooks), so they work in
// server and client components alike. See docs/RIVETALENT_DESIGN_SYSTEM.md.
import type { HTMLAttributes, ReactNode, ElementType } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

/* ── Layout ─────────────────────────────────────────────────────────────── */

export function Container({ className, as: Tag = 'div', size = 'default', ...props }:
  HTMLAttributes<HTMLElement> & { as?: ElementType; size?: 'narrow' | 'default' | 'wide' }) {
  const max = size === 'narrow' ? 'max-w-3xl' : size === 'wide' ? 'max-w-[1360px]' : 'max-w-[1200px]';
  return <Tag className={cn('mx-auto w-full px-5 sm:px-6 lg:px-8', max, className)} {...props} />;
}

/* ── Card ───────────────────────────────────────────────────────────────── */

export const cardVariants = cva('rounded-lg border bg-surface text-ink', {
  variants: {
    variant: {
      default: 'border-line shadow-card',
      flat: 'border-line',
      raised: 'border-line shadow-raised',
      inset: 'border-transparent bg-surface-2',
      interactive:
        'border-line shadow-card transition-[box-shadow,transform,border-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-line-strong hover:shadow-raised motion-reduce:hover:translate-y-0',
    },
    padding: { none: '', sm: 'p-4', md: 'p-5 sm:p-6', lg: 'p-6 sm:p-8' },
  },
  defaultVariants: { variant: 'default', padding: 'md' },
});

export function Card({ className, variant, padding, as: Tag = 'div', ...props }:
  HTMLAttributes<HTMLElement> & VariantProps<typeof cardVariants> & { as?: ElementType }) {
  return <Tag className={cn(cardVariants({ variant, padding }), className)} {...props} />;
}

/* ── Badge ──────────────────────────────────────────────────────────────── */

export const badgeVariants = cva('inline-flex items-center gap-1 whitespace-nowrap rounded-full font-semibold leading-none', {
  variants: {
    tone: {
      neutral: 'bg-surface-2 text-ink-2 ring-1 ring-inset ring-line',
      primary: 'bg-primary-soft text-primary-soft-ink',
      ai: 'bg-ai-soft text-ai-ink',
      success: 'bg-success-soft text-success-ink',
      warning: 'bg-warning-soft text-warning-ink',
      danger: 'bg-danger-soft text-danger-ink',
      solid: 'bg-navy text-white dark:bg-white dark:text-navy',
      outline: 'text-ink-2 ring-1 ring-inset ring-line-strong',
    },
    // Both sizes set 12px text (the floor); they differ in height and padding.
    size: { sm: 'h-5 px-2 text-xs', md: 'h-6 px-2.5 text-xs' },
  },
  defaultVariants: { tone: 'neutral', size: 'md' },
});

export function Badge({ className, tone, size, ...props }:
  HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone, size }), className)} {...props} />;
}

/** Small sparkle used to label AI-powered features. */
export function AISpark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={cn('h-3.5 w-3.5', className)} aria-hidden="true">
      <path d="M8 1.5c.4 2.9 1.6 4.1 4.5 4.5-2.9.4-4.1 1.6-4.5 4.5C7.6 7.6 6.4 6.4 3.5 6 6.4 5.6 7.6 4.4 8 1.5Z" fill="currentColor" />
      <path d="M12.6 9.6c.2 1.3.7 1.8 2 2-1.3.2-1.8.7-2 2-.2-1.3-.7-1.8-2-2 1.3-.2 1.8-.7 2-2Z" fill="currentColor" opacity=".7" />
    </svg>
  );
}

export function AIBadge({ children = 'AI', className, size = 'md' }: { children?: ReactNode; className?: string; size?: 'sm' | 'md' }) {
  return (
    <Badge tone="ai" size={size} className={className}>
      <AISpark className={size === 'sm' ? 'h-3 w-3' : undefined} />
      {children}
    </Badge>
  );
}

/* ── Icon badge ─────────────────────────────────────────────────────────── */

const iconBadgeVariants = cva('inline-grid shrink-0 place-items-center', {
  variants: {
    tone: {
      primary: 'bg-primary-soft text-primary-ink',
      ai: 'bg-ai-soft text-ai-ink',
      success: 'bg-success-soft text-success-ink',
      warning: 'bg-warning-soft text-warning-ink',
      danger: 'bg-danger-soft text-danger-ink',
      neutral: 'bg-surface-2 text-ink-2',
      navy: 'bg-navy text-white dark:bg-surface-3',
    },
    size: { sm: 'h-8 w-8 rounded-[9px] [&_svg]:h-4 [&_svg]:w-4', md: 'h-10 w-10 rounded-[11px] [&_svg]:h-5 [&_svg]:w-5', lg: 'h-12 w-12 rounded-[13px] [&_svg]:h-6 [&_svg]:w-6' },
  },
  defaultVariants: { tone: 'primary', size: 'md' },
});

export function IconBadge({ className, tone, size, ...props }:
  HTMLAttributes<HTMLSpanElement> & VariantProps<typeof iconBadgeVariants>) {
  return <span aria-hidden="true" className={cn(iconBadgeVariants({ tone, size }), className)} {...props} />;
}

/* ── Typography ─────────────────────────────────────────────────────────── */

/** Section kicker. `light` is for navy panels; only `ai` takes the cyan AI dot. */
export function Eyebrow({ children, className, tone = 'primary' }: { children: ReactNode; className?: string; tone?: 'primary' | 'ai' | 'light' }) {
  const color = tone === 'ai' ? 'text-ai-ink' : tone === 'light' ? 'text-brand-200' : 'text-primary-ink';
  const dot = tone === 'ai' ? 'bg-ai' : tone === 'light' ? 'bg-brand-300' : 'bg-primary';
  return (
    <span className={cn('inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em]', color, className)}>
      <span className={cn('h-1.5 w-1.5 rounded-full', dot)} aria-hidden="true" />
      {children}
    </span>
  );
}

export function SectionHeading({ eyebrow, title, description, align = 'left', className, as: Tag = 'h2', children }: {
  eyebrow?: ReactNode; title: ReactNode; description?: ReactNode; align?: 'left' | 'center';
  className?: string; as?: ElementType; children?: ReactNode;
}) {
  return (
    <div className={cn('flex flex-col gap-4', align === 'center' && 'items-center text-center', className)}>
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <Tag className={cn('max-w-3xl text-display-2 font-extrabold text-ink', align === 'center' && 'mx-auto')}>{title}</Tag>
      {description && (
        <p className={cn('max-w-2xl text-fluid-lead text-ink-3', align === 'center' && 'mx-auto')}>{description}</p>
      )}
      {children}
    </div>
  );
}

/** Title block for signed-in app pages (dashboard, tools, settings, admin). */
export function PageHeader({ title, description, actions, eyebrow, className, children }: {
  title: ReactNode; description?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode; className?: string; children?: ReactNode;
}) {
  return (
    <header className={cn('flex flex-col gap-4 pb-6 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="min-w-0">
        {eyebrow && <div className="mb-2">{eyebrow}</div>}
        <h1 className="text-[26px] font-extrabold leading-tight tracking-[-0.025em] text-ink sm:text-[30px]">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-[15px] text-ink-3">{description}</p>}
        {children}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

/* ── Stat ───────────────────────────────────────────────────────────────── */

export function Stat({ label, value, hint, icon, tone = 'primary', className }: {
  label: ReactNode; value: ReactNode; hint?: ReactNode; icon?: ReactNode;
  tone?: VariantProps<typeof iconBadgeVariants>['tone']; className?: string;
}) {
  return (
    <Card className={cn('flex items-start gap-4', className)} padding="md">
      {icon && <IconBadge tone={tone}>{icon}</IconBadge>}
      <div className="min-w-0">
        <div className="text-[13px] font-medium text-ink-3">{label}</div>
        <div className="mt-1 text-[26px] font-extrabold leading-none tracking-[-0.02em] text-ink tabular">{value}</div>
        {hint && <div className="mt-1.5 text-xs text-ink-4">{hint}</div>}
      </div>
    </Card>
  );
}

/* ── Match ring ─────────────────────────────────────────────────────────── */

/** Circular AI match score (0-100). */
export function MatchRing({ value, size = 56, label = 'match', className }: { value: number; size?: number; label?: string; className?: string }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  const r = 22, c = 2 * Math.PI * r;
  const stroke = v >= 75 ? 'stroke-success' : v >= 50 ? 'stroke-primary' : 'stroke-warning';
  return (
    <div className={cn('relative inline-grid shrink-0 place-items-center', className)} style={{ width: size, height: size }}
      role="img" aria-label={`${v}% ${label}`}>
      <svg viewBox="0 0 52 52" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="26" cy="26" r={r} fill="none" strokeWidth="5" className="stroke-surface-3" />
        <circle cx="26" cy="26" r={r} fill="none" strokeWidth="5" strokeLinecap="round" className={cn(stroke, 'transition-[stroke-dashoffset] duration-700 ease-out')}
          strokeDasharray={c} strokeDashoffset={c * (1 - v / 100)} />
      </svg>
      <span className="text-[13px] font-extrabold tracking-[-0.02em] text-ink tabular" aria-hidden="true">{v}<span className="text-xs font-bold text-ink-4">%</span></span>
    </div>
  );
}

/* ── Feedback states ────────────────────────────────────────────────────── */

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton', className)} aria-hidden="true" />;
}

export function EmptyState({ art, icon, title, description, actions, className, compact = false, headingLevel: Heading = 'h3' }: {
  art?: ReactNode; icon?: ReactNode; title: ReactNode; description?: ReactNode; actions?: ReactNode; className?: string; compact?: boolean;
  /** Use 'h2' when the empty state sits directly under the page's h1. */
  headingLevel?: 'h2' | 'h3';
}) {
  return (
    <div className={cn('flex flex-col items-center text-center', compact ? 'gap-3 px-4 py-8' : 'gap-4 px-6 py-14', className)}>
      {art ?? (icon && <IconBadge tone="primary" size="lg">{icon}</IconBadge>)}
      <div className="max-w-md">
        <Heading className={cn('font-bold tracking-[-0.015em] text-ink', compact ? 'text-base' : 'text-lg')}>{title}</Heading>
        {description && <p className="mt-1.5 text-sm leading-relaxed text-ink-3">{description}</p>}
      </div>
      {actions && <div className="mt-1 flex flex-wrap items-center justify-center gap-2">{actions}</div>}
    </div>
  );
}

export function InlineAlert({ tone = 'danger', title, children, className, icon }: {
  tone?: 'danger' | 'warning' | 'success' | 'primary' | 'ai'; title?: ReactNode; children?: ReactNode; className?: string; icon?: ReactNode;
}) {
  const tones = {
    danger: 'border-danger/25 bg-danger-soft text-danger-ink',
    warning: 'border-warning/30 bg-warning-soft text-warning-ink',
    success: 'border-success/25 bg-success-soft text-success-ink',
    primary: 'border-primary/20 bg-primary-soft text-primary-soft-ink',
    ai: 'border-ai/25 bg-ai-soft text-ai-ink',
  } as const;
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cn('flex gap-3 rounded-md border px-4 py-3 text-sm', tones[tone], className)}>
      {icon && <span className="mt-0.5 shrink-0 [&_svg]:h-4 [&_svg]:w-4">{icon}</span>}
      <div className="min-w-0">
        {title && <div className="font-semibold">{title}</div>}
        {children && <div className={cn(title && 'mt-0.5')}>{children}</div>}
      </div>
    </div>
  );
}
