// Presentational building blocks shared by the admin and agent consoles:
// data tables, filter chips, segmented switches, pagination, switches and
// section cards. Private folder (leading underscore), so it never becomes a
// route. No hooks and no data logic: every handler is passed in by the page.
import Link from 'next/link';
import {
  forwardRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TdHTMLAttributes,
  type ThHTMLAttributes,
} from 'react';
import { AlertCircle, ChevronLeft, ChevronRight, RotateCw, Search } from 'lucide-react';
import { cn, formatRelativeDate } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { controlClass } from '@/components/ui/Field';
import { IconBadge } from '@/components/ui/primitives';

/* ── Honest values ──────────────────────────────────────────────────────── */
// Failed or missing data must never read like a real value: no "almost 57
// years ago" for a null/epoch date, no "NaN%" for an empty denominator, no
// "₦0" for a request that failed.

/** A present, parseable, plausible date (rejects null, garbage and the 1970 epoch). */
export function validDate(value: string | number | Date | null | undefined): Date | null {
  if (value === null || value === undefined || value === '') return null;
  const d = value instanceof Date ? value : new Date(value);
  const t = d.getTime();
  if (!Number.isFinite(t) || d.getFullYear() < 2000) return null;
  return d;
}

/** "3 hours ago", or the fallback when the date is missing or bogus. */
export function relativeOr(value: string | null | undefined, fallback = 'Never'): string {
  const d = validDate(value);
  return d ? formatRelativeDate(d.toISOString()) : fallback;
}

/** Locale date and time, or the fallback when the date is missing or bogus. */
export function dateTimeOr(value: string | null | undefined, fallback = '—'): string {
  const d = validDate(value);
  return d ? d.toLocaleString() : fallback;
}

/** Whole-number percentage, or null when the denominator is zero/unknown. */
export function percentOf(part: number, whole: number): number | null {
  if (!Number.isFinite(part) || !Number.isFinite(whole) || whole <= 0) return null;
  return Math.round((part / whole) * 100);
}

/* ── Plan names ─────────────────────────────────────────────────────────── */
// One display name per stored plan key, so no table calls a Day Pass "Daily"
// while the next calls it "Day Pass".
const PLAN_NAMES: Record<string, string> = {
  free: 'Free', daily: 'Day Pass', pro: 'Pro', pro_annual: 'Pro (annual)', admin: 'Admin',
};

/** Display name for a plan key ('daily' → 'Day Pass'). Unknown keys are shown as stored. */
export function planName(plan: string | null | undefined): string {
  if (!plan) return '—';
  return PLAN_NAMES[plan] ?? plan;
}

/** A dash that tells sighted (tooltip) and screen-reader users why there is no value. */
export function NoValue({ reason, className }: { reason: string; className?: string }) {
  return (
    <span title={reason} className={cn('cursor-help', className)}>
      <span aria-hidden="true">—</span>
      <span className="sr-only">{reason}</span>
    </span>
  );
}

/** Error panel for a failed load: says what failed and offers a retry. */
export function LoadError({ title, children, onRetry, retrying, className }: {
  title: ReactNode; children?: ReactNode; onRetry?: () => void; retrying?: boolean; className?: string;
}) {
  return (
    <div role="alert" className={cn('flex flex-col items-start gap-3 rounded-md border border-danger/25 bg-danger-soft px-4 py-3.5 text-sm text-danger-ink sm:flex-row sm:items-center', className)}>
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 sm:mt-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{title}</p>
        {children && <p className="mt-0.5">{children}</p>}
      </div>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} loading={retrying} disabled={retrying} className="h-11 shrink-0 md:h-9">
          {!retrying && <RotateCw className="h-4 w-4" aria-hidden="true" />} Retry
        </Button>
      )}
    </div>
  );
}

/* ── Section card ───────────────────────────────────────────────────────── */

type Tone = 'primary' | 'ai' | 'success' | 'warning' | 'danger' | 'neutral' | 'navy';

/** Card with a titled header row and a padded body. */
export function SectionCard({
  title, description, icon, iconTone = 'neutral', actions, children, className, bodyClassName, as: Tag = 'section', id,
}: {
  title?: ReactNode; description?: ReactNode; icon?: ReactNode; iconTone?: Tone; actions?: ReactNode;
  children?: ReactNode; className?: string; bodyClassName?: string; as?: 'section' | 'div'; id?: string;
}) {
  return (
    <Tag id={id} className={cn('rounded-lg border border-line bg-surface shadow-card', className)}>
      {(title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-5">
          <div className="flex min-w-0 items-start gap-3">
            {icon && <IconBadge tone={iconTone} size="sm">{icon}</IconBadge>}
            <div className="min-w-0 pt-px">
              {title && <h2 className="text-[15px] font-bold tracking-[-0.01em] text-ink">{title}</h2>}
              {description && <p className="mt-0.5 text-[13px] leading-relaxed text-ink-3">{description}</p>}
            </div>
          </div>
          {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={cn('p-4 sm:p-5', bodyClassName)}>{children}</div>
    </Tag>
  );
}

/* ── Stat tile ──────────────────────────────────────────────────────────── */

/** Compact metric tile. Pass `href` to make the whole tile a link. */
export function StatTile({
  label, value, hint, icon, tone = 'primary', href, className, onClick, active, pressedLabel,
}: {
  label: ReactNode; value: ReactNode; hint?: ReactNode; icon?: ReactNode; tone?: Tone; href?: string;
  className?: string; onClick?: () => void; active?: boolean; pressedLabel?: string;
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <span className="text-[13px] font-medium text-ink-3">{label}</span>
        {icon && <IconBadge tone={tone} size="sm">{icon}</IconBadge>}
      </div>
      <div className="mt-2 text-[24px] font-extrabold leading-none tracking-[-0.02em] text-ink tabular">{value}</div>
      {/* Wraps rather than truncates: a hint that explains a figure must be read in full. */}
      {hint && <div className="mt-2 break-words text-xs leading-snug text-ink-4">{hint}</div>}
    </>
  );
  const base = 'block rounded-lg border border-line bg-surface p-4 text-left shadow-card';
  const interactive =
    'transition-[box-shadow,transform,border-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-line-strong hover:shadow-raised motion-reduce:hover:translate-y-0';
  if (href) {
    return <Link href={href} className={cn(base, interactive, className)}>{body}</Link>;
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} aria-pressed={active} aria-label={pressedLabel}
        className={cn(base, interactive, 'w-full', active && 'border-primary ring-2 ring-primary/20', className)}>
        {body}
      </button>
    );
  }
  return <div className={cn(base, className)}>{body}</div>;
}

/* ── Tables ─────────────────────────────────────────────────────────────── */

/** Surface card that holds a table or list, with optional toolbar and footer. */
export function TableCard({ toolbar, footer, children, className }: {
  toolbar?: ReactNode; footer?: ReactNode; children: ReactNode; className?: string;
}) {
  return (
    <div className={cn('overflow-hidden rounded-lg border border-line bg-surface shadow-card', className)}>
      {toolbar && <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-3 sm:px-4">{toolbar}</div>}
      {children}
      {footer}
    </div>
  );
}

/** Horizontally scrollable table, 13px text. */
export function DataTable({ children, className, caption }: { children: ReactNode; className?: string; caption?: string }) {
  return (
    <div className="overflow-x-auto">
      <table className={cn('w-full border-collapse text-[13px] text-ink-2', className)}>
        {caption && <caption className="sr-only">{caption}</caption>}
        {children}
      </table>
    </div>
  );
}

export function THead({ children }: { children: ReactNode }) {
  return <thead className="border-b border-line bg-surface-2">{children}</thead>;
}

export function Th({ className, numeric, ...props }: ThHTMLAttributes<HTMLTableCellElement> & { numeric?: boolean }) {
  return (
    <th scope="col"
      className={cn('whitespace-nowrap px-4 py-2.5 text-left text-xs font-semibold text-ink-3', numeric && 'text-right', className)}
      {...props} />
  );
}

export function Td({ className, numeric, ...props }: TdHTMLAttributes<HTMLTableCellElement> & { numeric?: boolean }) {
  return <td className={cn('px-4 py-3 align-middle', numeric && 'whitespace-nowrap text-right tabular', className)} {...props} />;
}

/** Row class: divider plus hover tint. */
export const rowClass = 'border-t border-line first:border-t-0 transition-colors hover:bg-surface-2';

/** Full-width table row for empty / loading / error states. */
export function TableMessageRow({ colSpan, children }: { colSpan: number; children: ReactNode }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-2">{children}</td>
    </tr>
  );
}

/* ── Inputs ─────────────────────────────────────────────────────────────── */

/** Text input with a leading search icon. 44px on mobile, 40px from md. */
export const SearchInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { wrapperClassName?: string }>(
  function SearchInput({ className, wrapperClassName, ...props }, ref) {
    return (
      <div className={cn('relative min-w-0', wrapperClassName)}>
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-4" aria-hidden="true" />
        <input ref={ref} className={cn(controlClass, 'h-11 pl-10 pr-3.5 md:h-10 md:text-sm', className)} {...props} />
      </div>
    );
  },
);

/** Compact select for toolbars (same control styling as Field's Select). */
export const ToolbarSelect = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  function ToolbarSelect({ className, ...props }, ref) {
    return <select ref={ref} className={cn(controlClass, 'h-11 w-auto pl-3.5 pr-9 md:h-10 md:text-sm', className)} {...props} />;
  },
);

/** Small checkbox styled with tokens (keeps the native control). */
export const checkboxClass =
  'h-4 w-4 shrink-0 cursor-pointer rounded-[5px] border-2 border-line-control bg-surface text-primary focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:ring-offset-surface dark:bg-surface-2';

/* ── Filters ────────────────────────────────────────────────────────────── */

/** Pill filter that can be toggled on; pairs with a count. */
export function ChipButton({ active, className, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button type="button" aria-pressed={active}
      className={cn(
        'inline-flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-[13px] font-medium transition-colors md:h-9',
        active
          ? 'border-primary/40 bg-primary-soft font-semibold text-primary-soft-ink'
          : 'border-line-strong bg-surface text-ink-2 hover:border-ink-5 hover:bg-surface-2 hover:text-ink',
        className,
      )}
      {...props}>
      {children}
    </button>
  );
}

/** Count bubble inside a chip or tab. */
export function Count({ children, active }: { children: ReactNode; active?: boolean }) {
  return (
    <span className={cn('rounded-full px-1.5 py-px text-xs font-semibold tabular',
      active ? 'bg-primary/15 text-primary-soft-ink' : 'bg-surface-2 text-ink-3')}>
      {children}
    </span>
  );
}

/** Segmented control: a set of mutually exclusive views. */
export function Segmented({ label, children, className }: { label?: string; children: ReactNode; className?: string }) {
  return (
    <div role="group" aria-label={label}
      className={cn('inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-md border border-line bg-surface-2 p-1', className)}>
      {children}
    </div>
  );
}

export function SegmentedButton({ active, className, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button type="button" aria-pressed={active}
      className={cn(
        'inline-flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[7px] px-3 text-[13px] font-semibold transition-colors md:h-8',
        active ? 'bg-surface text-ink shadow-xs ring-1 ring-line' : 'text-ink-3 hover:text-ink',
        className,
      )}
      {...props}>
      {children}
    </button>
  );
}

/* ── Switch ─────────────────────────────────────────────────────────────── */

/** Accessible on/off switch. The hit area is padded out to 44px. */
export function Switch({ checked, onClick, disabled, label, className, title }: {
  checked: boolean; onClick?: () => void; disabled?: boolean; label?: string; className?: string; title?: string;
}) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} title={title}
      disabled={disabled} onClick={onClick}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-150',
        'before:absolute before:-inset-2.5',
        'disabled:cursor-not-allowed disabled:opacity-45',
        checked ? 'bg-primary' : 'bg-surface-3 ring-1 ring-inset ring-line-strong',
        className,
      )}>
      <span aria-hidden="true"
        className={cn('inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform duration-150 ease-out',
          checked ? 'translate-x-[22px]' : 'translate-x-0.5')} />
    </button>
  );
}

/* ── Pagination ─────────────────────────────────────────────────────────── */

export function Pager({ summary, onPrev, onNext, prevDisabled, nextDisabled, prevLabel = 'Previous', nextLabel = 'Next', className }: {
  summary: ReactNode; onPrev: () => void; onNext: () => void; prevDisabled?: boolean; nextDisabled?: boolean;
  prevLabel?: string; nextLabel?: string; className?: string;
}) {
  return (
    <nav aria-label="Pagination" className={cn('flex items-center justify-between gap-3 border-t border-line px-4 py-3', className)}>
      <p className="text-[13px] text-ink-3 tabular">{summary}</p>
      <div className="flex items-center gap-2">
        <Button variant="secondary" size="sm" onClick={onPrev} disabled={prevDisabled} className="h-11 md:h-9">
          <ChevronLeft className="h-4 w-4" aria-hidden="true" /> {prevLabel}
        </Button>
        <Button variant="secondary" size="sm" onClick={onNext} disabled={nextDisabled} className="h-11 md:h-9">
          {nextLabel} <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}

/* ── Misc ───────────────────────────────────────────────────────────────── */

/** Small icon-only action for table rows (36px, 44px on touch screens). */
export const rowActionClass =
  'inline-grid h-11 w-11 place-items-center rounded-md text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink md:h-8 md:w-8 disabled:pointer-events-none disabled:opacity-50';

/** Danger-tinted variant of rowActionClass for destructive row actions. */
export const rowDangerClass =
  'inline-grid h-11 w-11 place-items-center rounded-md text-ink-3 transition-colors hover:bg-danger-soft hover:text-danger-ink md:h-8 md:w-8 disabled:pointer-events-none disabled:opacity-50';

/** Letter tile used where a company or provider has no logo. */
export function InitialTile({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span aria-hidden="true"
      className={cn('grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-[10px] bg-surface-2 text-[13px] font-bold text-ink-2 ring-1 ring-inset ring-line', className)}>
      {children}
    </span>
  );
}

/** Label/value row for detail panels. */
export function MetaRow({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2 text-[13px]">
      <dt className="shrink-0 text-ink-3">{label}</dt>
      <dd className="min-w-0 truncate text-right font-medium text-ink">{children}</dd>
    </div>
  );
}
