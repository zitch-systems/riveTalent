// app/(member)/cv/_components/tool-ui.tsx
// Shared, presentational building blocks for the career tools (CV Builder,
// Cover Letters, Job Match, AI Interview, Interview prep), so the five
// workspaces share one page frame, one panel style and one score palette.
// Server-safe: no hooks and no state, so the client pages can import it.
import type { ReactNode, Ref } from 'react';
import { Card, Container, Eyebrow, IconBadge } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';

/** Page frame for a career tool: width, gutters and vertical rhythm. */
export function ToolPage({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <Container size="wide" className={cn('py-6 sm:py-8 lg:py-10 print:max-w-none print:p-0', className)}>
      {children}
    </Container>
  );
}

/** Kicker above every career-tool title, with room for a badge. */
export function ToolEyebrow({ children }: { children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <Eyebrow>Career tools</Eyebrow>
      {children}
    </div>
  );
}

/** A titled card: the input and output panels of every tool. */
export function ToolPanel({
  title, description, icon, actions, children, className, bodyClassName, headingId, headingRef,
}: {
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  /** Lets a control point at the panel title with aria-labelledby. */
  headingId?: string;
  /** Lets the page move focus to the panel title (it then takes tabIndex -1). */
  headingRef?: Ref<HTMLHeadingElement>;
}) {
  return (
    <Card as="section" padding="none" aria-labelledby={headingId} className={cn('min-w-0', className)}>
      <div className="flex items-start gap-3 border-b border-line px-5 py-4 sm:px-6">
        {icon && <IconBadge tone="primary" size="sm" className="mt-px">{icon}</IconBadge>}
        <div className="min-w-0 flex-1">
          <h2
            id={headingId}
            ref={headingRef}
            tabIndex={headingRef ? -1 : undefined}
            className="scroll-mt-24 text-[15px] font-bold leading-snug tracking-[-0.01em] text-ink"
          >
            {title}
          </h2>
          {description && <p className="mt-0.5 text-[13px] leading-relaxed text-ink-3">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
      <div className={cn('p-5 sm:p-6', bodyClassName)}>{children}</div>
    </Card>
  );
}

/** Small uppercase label that groups related fields inside a panel. */
export function GroupTitle({ children, className, as: Tag = 'h3' }: { children: ReactNode; className?: string; as?: 'h3' | 'legend' | 'div' }) {
  return <Tag className={cn('text-xs font-bold uppercase tracking-[0.12em] text-ink-3', className)}>{children}</Tag>;
}

/* ── Scores ─────────────────────────────────────────────────────────────── */

export type ScoreTone = 'success' | 'primary' | 'warning';

/** Score bands, matching MatchRing: 75+ strong, 50+ fair, below 50 low. */
export function scoreTone(n: number): ScoreTone {
  return n >= 75 ? 'success' : n >= 50 ? 'primary' : 'warning';
}

const METER_FILL: Record<ScoreTone, string> = {
  success: 'bg-success',
  primary: 'bg-primary',
  warning: 'bg-warning',
};

/** Horizontal score bar (0-100). Decorative: always print the value beside it. */
export function Meter({ value, tone, size = 'md', className }: {
  value: number; tone?: ScoreTone; size?: 'sm' | 'md'; className?: string;
}) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div aria-hidden="true" className={cn('overflow-hidden rounded-full bg-surface-3', size === 'sm' ? 'h-1.5' : 'h-2', className)}>
      <div
        className={cn('h-full rounded-full transition-[width] duration-500 ease-out motion-reduce:transition-none', METER_FILL[tone ?? scoreTone(v)])}
        style={{ width: `${v}%` }}
      />
    </div>
  );
}

/* ── Example content ────────────────────────────────────────────────────── */

/** Name on the CV Builder's sample CV. "(example)" keeps it from passing as a member's own. */
export const SAMPLE_CV_NAME = 'Ada Obi (example)';

/**
 * True when a CV Builder draft (rj44-cv-draft) holds sample content, not the
 * member's own: the current example, or the "Ada Obi" CV that earlier
 * versions of the builder started every member with and saved on Save CV.
 * The CV Builder labels such a draft as an example; Job Match and AI
 * Interview ignore it, so an invented persona never supplies skills or a role.
 */
export function isSampleCv(cv: { name?: unknown; email?: unknown }): boolean {
  const name = typeof cv.name === 'string' ? cv.name.trim() : '';
  const email = typeof cv.email === 'string' ? cv.email.trim().toLowerCase() : '';
  return name === SAMPLE_CV_NAME || (name === 'Ada Obi' && email === 'ada.obi@gmail.com');
}

/**
 * Banner shown while a tool holds sample content instead of the member's
 * own, so an example is never mistaken for real data. Hidden when printing.
 */
export function ExampleNotice({ title = 'You are looking at an example', children, actions, className }: {
  title?: ReactNode; children?: ReactNode; actions?: ReactNode; className?: string;
}) {
  return (
    <div
      role="status"
      className={cn(
        'flex flex-col gap-3 rounded-md border border-warning/30 bg-warning-soft px-4 py-3 text-sm text-warning-ink sm:flex-row sm:items-center sm:justify-between print:hidden',
        className,
      )}
    >
      <div className="min-w-0">
        <div className="font-semibold">{title}</div>
        {children && <p className="mt-0.5">{children}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
