'use client';
// components/member/ui.tsx
//
// Small presentational pieces shared by the member-core screens (dashboard,
// applications, saved jobs, alerts, profile), so they share one page frame,
// one panel style, one status vocabulary and one company tile.
import Image from 'next/image';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import {
  ArrowRight, Building2, CalendarClock, CircleCheck, CircleDot, CircleX, Eye, Send, Undo2,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { HIDDEN_COMPANY_LABEL } from '@/lib/jobs/company-mask';
import { documentHasSupabaseAuthCookie } from '@/lib/supabase/cookies';
import { Badge, Card, Container, IconBadge, cardVariants } from '@/components/ui/primitives';
import { buttonVariants, Spinner } from '@/components/ui/Button';
import type { ApplicationStatus } from '@/lib/types';

/* ── Page frame ─────────────────────────────────────────────────────────── */

/** Width, gutters and vertical rhythm for a member page (matches the career tools). */
export function MemberPage({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <Container size="wide" className={cn('py-6 sm:py-8 lg:py-10', className)}>
      {children}
    </Container>
  );
}

/* ── Panel ──────────────────────────────────────────────────────────────── */

/** A titled card with a header strip, the standard container for a block of content. */
export function MemberPanel({
  title, description, icon, iconTone = 'primary', actions, children, className, bodyClassName, headingId, as = 'section',
}: {
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  /** `ai` only for model-backed features (Interview prep, CV review). */
  iconTone?: 'primary' | 'ai' | 'neutral' | 'success' | 'warning' | 'danger';
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  headingId?: string;
  as?: 'section' | 'div';
}) {
  return (
    <Card as={as} padding="none" aria-labelledby={headingId} className={cn('min-w-0', className)}>
      <div className="flex items-start gap-3 border-b border-line px-5 py-4 sm:px-6">
        {icon && <IconBadge tone={iconTone} size="sm" className="mt-px">{icon}</IconBadge>}
        <div className="min-w-0 flex-1">
          <h2 id={headingId} className="text-[15px] font-bold leading-snug tracking-[-0.01em] text-ink">{title}</h2>
          {description && <p className="mt-0.5 text-[13px] leading-relaxed text-ink-3">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
      <div className={cn('p-5 sm:p-6', bodyClassName)}>{children}</div>
    </Card>
  );
}

/** Heading row for a page section: title, one line of context, optional link. */
export function SectionHeader({ id, title, description, action, className }: {
  id?: string; title: ReactNode; description?: ReactNode; action?: ReactNode; className?: string;
}) {
  return (
    <div className={cn('mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-2', className)}>
      <div className="min-w-0">
        <h2 id={id} className="text-lg font-bold leading-tight tracking-[-0.015em] text-ink">{title}</h2>
        {description && <p className="mt-1 text-[13px] leading-relaxed text-ink-3">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/** "View all" style text link used in section and panel headers. */
export function MoreLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="group inline-flex min-h-[44px] items-center gap-1 rounded-sm text-[13px] font-semibold text-primary-ink hover:underline sm:min-h-0"
    >
      {children}
      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
    </Link>
  );
}

/**
 * Stat tile that links to its detail page. Same type scale as the Stat
 * primitive; below `sm` it drops the icon and hint (and can use a shorter
 * label) so three tiles fit side by side on a phone.
 */
export function StatLink({ href, label, shortLabel, value, hint, icon }: {
  href: string; label: string; shortLabel?: string; value: ReactNode; hint?: ReactNode; icon: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={cn(
        cardVariants({ variant: 'interactive', padding: 'none' }),
        'group flex h-full min-w-0 flex-col p-3.5 sm:flex-row sm:items-start sm:gap-4 sm:p-5 lg:p-6',
      )}
    >
      <IconBadge tone="primary" className="hidden sm:inline-grid">{icon}</IconBadge>
      <div className="min-w-0">
        <div className="text-xs font-medium text-ink-3 sm:text-[13px]">
          {shortLabel ? (
            <>
              <span className="sm:hidden">{shortLabel}</span>
              <span className="hidden sm:inline">{label}</span>
            </>
          ) : label}
        </div>
        <div className="tabular mt-1.5 text-[22px] font-extrabold leading-none tracking-[-0.02em] text-ink sm:mt-1 sm:text-[26px]">{value}</div>
        {hint && (
          <div className="mt-1.5 hidden items-center gap-1 text-xs text-ink-4 transition-colors group-hover:text-primary-ink sm:flex">
            {hint}
            <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
          </div>
        )}
      </div>
    </Link>
  );
}

/** Small uppercase label above a group of rows or fields. */
export function GroupLabel({ children, className, as: Tag = 'h3', id }: {
  children: ReactNode; className?: string; as?: 'h2' | 'h3' | 'div'; id?: string;
}) {
  return <Tag id={id} className={cn('text-xs font-bold uppercase tracking-[0.12em] text-ink-3', className)}>{children}</Tag>;
}

/* ── Application status ─────────────────────────────────────────────────── */

type BadgeTone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'outline';

// Active stages are blue (the icon and word tell them apart), an offer is
// green and closed applications are grey. Amber stays for warnings only.
export const STATUS_META: Record<ApplicationStatus, { label: string; tone: BadgeTone; icon: LucideIcon }> = {
  applied:   { label: 'Applied',   tone: 'primary', icon: Send },
  screening: { label: 'Screening', tone: 'primary', icon: Eye },
  interview: { label: 'Interview', tone: 'primary', icon: CalendarClock },
  offer:     { label: 'Offer',     tone: 'success', icon: CircleCheck },
  rejected:  { label: 'Rejected',  tone: 'neutral', icon: CircleX },
  withdrawn: { label: 'Withdrawn', tone: 'outline', icon: Undo2 },
};

/** Status chip: always a word and an icon, never colour alone. */
export function StatusBadge({ status, label, size = 'md', className }: {
  status: string; label?: string; size?: 'sm' | 'md'; className?: string;
}) {
  const meta = STATUS_META[status as ApplicationStatus];
  const Icon = meta?.icon ?? CircleDot;
  const text = label ?? meta?.label ?? (status ? status.charAt(0).toUpperCase() + status.slice(1) : 'Unknown');
  return (
    <Badge tone={meta?.tone ?? 'neutral'} size={size} className={cn('gap-1.5', className)}>
      <Icon className="h-3 w-3" aria-hidden="true" />
      {text}
    </Badge>
  );
}

/* ── Company tile ───────────────────────────────────────────────────────── */

const AVATAR_SIZE = { sm: 32, md: 40, lg: 44 } as const;

/**
 * Logo tile for a job's employer. Shows the logo when the API sent an https
 * URL, otherwise initials. Masked employers ("Hidden Company") get a neutral
 * building icon, so the tile never hints at who it is. Decorative: the
 * company name is always printed next to it.
 */
export function CompanyAvatar({ logo, company, size = 'md', muted = false, className }: {
  logo?: string | null; company?: string | null; size?: keyof typeof AVATAR_SIZE; muted?: boolean; className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const px = AVATAR_SIZE[size];
  const url = typeof logo === 'string' && /^https:\/\//i.test(logo) ? logo : null;
  const name = (company ?? '').trim();
  const hidden = !name || name === HIDDEN_COMPANY_LABEL;
  const initials = hidden ? '' : name.split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  const showImage = !!url && !hidden && !failed;

  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-grid shrink-0 place-items-center overflow-hidden rounded-[10px] border border-line font-bold tracking-[-0.01em]',
        showImage ? 'bg-white' : hidden ? 'bg-surface-2 text-ink-4' : 'bg-primary-soft text-primary-soft-ink',
        size === 'sm' ? 'text-xs' : 'text-[13px]',
        muted && 'opacity-70 grayscale',
        className,
      )}
      style={{ width: px, height: px }}
    >
      {showImage ? (
        <Image src={url} alt="" width={px} height={px} unoptimized className="h-full w-full object-contain p-1" onError={() => setFailed(true)} />
      ) : hidden ? (
        <Building2 className={size === 'sm' ? 'h-4 w-4' : 'h-[18px] w-[18px]'} />
      ) : (
        initials
      )}
    </span>
  );
}

/* ── Session fallback ───────────────────────────────────────────────────── */

/**
 * Shown when a page finished loading without a user. A Supabase auth cookie
 * still in the browser means the session is being re-read (not logged out),
 * so offer Reload; otherwise ask the person to sign in again.
 */
export function SessionFallback({ next, noun }: { next: string; noun: string }) {
  const cookiePresent = typeof document !== 'undefined' && documentHasSupabaseAuthCookie();
  if (cookiePresent) return (
    <div className="mx-auto flex max-w-[500px] flex-col items-center px-5 py-20 text-center" role="status">
      <Spinner className="mb-5 h-8 w-8 text-primary" />
      <p className="mb-6 text-[15px] leading-relaxed text-ink-2">Verifying your session… If this doesn’t clear in a moment, reload — or sign in again.</p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button type="button" onClick={() => window.location.reload()} className={buttonVariants({ variant: 'primary' })}>
          Reload
        </button>
        <Link href={`/login?next=${next}`} className={buttonVariants({ variant: 'secondary' })}>
          Sign in again
        </Link>
      </div>
    </div>
  );
  return (
    <div className="mx-auto flex max-w-[500px] flex-col items-center px-5 py-20 text-center">
      <p className="mb-6 text-[15px] leading-relaxed text-ink-2">Your session expired. Please sign in to view your {noun}.</p>
      <Link href={`/login?next=${next}`} className={buttonVariants({ variant: 'primary' })}>
        Sign in
      </Link>
    </div>
  );
}
