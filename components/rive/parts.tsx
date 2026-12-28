'use client';
// components/rive/parts.tsx — what every Rive AI screen shares: running a
// request, the waiting state and the message when something went wrong.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowLeft, Check } from 'lucide-react';
import { BrandLoader } from '@/components/ui/BrandLoader';
import { Button, buttonVariants } from '@/components/ui/Button';
import { InlineAlert } from '@/components/ui/primitives';
import type { DraftOwner } from '@/lib/member/drafts';
import { RiveProblem, whenAgain } from '@/lib/rive/client';
import { cvInUse } from '@/lib/rive/my-cv';
import { cn } from '@/lib/utils';

/** Runs one request at a time and keeps the reason when it fails. */
export function useRiveTask() {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<RiveProblem | null>(null);
  const running = useRef(false);
  const run = useCallback(async (work: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setProblem(null);
    try { await work(); }
    catch (err) { setProblem(err instanceof RiveProblem ? err : new RiveProblem('Something went wrong on this page. Please try again.')); }
    finally { running.current = false; setBusy(false); }
  }, []);
  return { busy, problem, run, clear: useCallback(() => setProblem(null), []) };
}

/** Saves what somebody is typing: a moment after they stop, and at once when
 *  they leave. Phones close pages in the background without asking. */
export function useKeep<T>(value: T, save: (value: T) => void) {
  const now = useRef({ value, save, kept: value });
  useEffect(() => { now.current = { ...now.current, value, save }; });
  const keep = useCallback(() => {
    const { value, save, kept } = now.current;
    if (value === kept) return;
    now.current.kept = value;
    save(value);
  }, []);
  useEffect(() => {
    const timer = setTimeout(keep, 600);
    return () => clearTimeout(timer);
  }, [value, keep]);
  useEffect(() => {
    window.addEventListener('pagehide', keep);
    document.addEventListener('visibilitychange', keep);
    return () => { window.removeEventListener('pagehide', keep); document.removeEventListener('visibilitychange', keep); keep(); };
  }, [keep]);
}

/** Says which CV a tool works from, because a member can have two here. */
export function CvInUse({ owner, className }: { owner: DraftOwner; className?: string }) {
  const from = cvInUse(owner);
  return (
    <p className={cn('text-[13px] leading-relaxed text-ink-3', className)}>
      {from === 'builder' ? <>Rive AI works from the CV in your <Link href="/cv" className="font-semibold text-primary-ink underline underline-offset-2">CV Builder</Link>.</>
        : from === 'upload' ? <>Rive AI works from the <Link href="/rive-ai" className="font-semibold text-primary-ink underline underline-offset-2">CV you uploaded</Link>.</>
        : <><Link href="/rive-ai" className="font-semibold text-primary-ink underline underline-offset-2">Upload your CV</Link> first and the questions fit your own experience.</>}
    </p>
  );
}

/** The wait, with the step it is on. Says how long it takes because it takes long. */
export function Working({ steps, at = 0, hint, className }: { steps: string[]; at?: number; hint?: string; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center px-5 py-10 text-center', className)}>
      <BrandLoader size={76} label={steps[at]} className={steps.length > 1 ? '[&>span]:sr-only' : '[&>span]:text-base [&>span]:font-bold [&>span]:text-ink'} />
      {steps.length > 1 && (
        <ol className="mt-5 space-y-2 text-left text-sm">
          {steps.map((step, i) => (
            <li key={step} className={cn('flex items-center gap-2.5', i === at ? 'font-bold text-ink' : i < at ? 'text-ink-2' : 'text-ink-4')}>
              <span aria-hidden="true" className={cn('grid h-5 w-5 place-items-center rounded-full', i < at ? 'bg-success-soft text-success-ink' : i === at ? 'border-2 border-primary' : 'border-2 border-line-strong')}>
                {i < at && <Check className="h-3 w-3" strokeWidth={3} />}
              </span>
              {step}{i < at && <span className="sr-only"> (done)</span>}
            </li>
          ))}
        </ol>
      )}
      {hint && <p className="mt-5 max-w-[34ch] text-[13px] leading-relaxed text-ink-3">{hint}</p>}
    </div>
  );
}

export function Problem({ problem, onRetry, instead, className }: {
  problem: RiveProblem | null; onRetry?: () => void;
  /** Another way to go on, such as the quick version without AI. */
  instead?: ReactNode; className?: string;
}) {
  const path = usePathname();
  if (!problem) return null;
  const limit = !!problem.retryAt;
  const again = limit ? whenAgain(problem.retryAt) : '';
  return (
    <InlineAlert tone={limit ? 'warning' : 'danger'} className={className}>
      <p>{problem.message}{again && ` You can use it again ${again}.`}</p>
      <div className="mt-3 flex flex-wrap gap-2 empty:hidden">
        {problem.signedOut && <Link href={`/login?next=${encodeURIComponent(path)}`} className={buttonVariants({ size: 'sm', className: 'max-sm:h-11' })}>Log in</Link>}
        {problem.upgrade && <Link href="/pricing" className={buttonVariants({ size: 'sm', className: 'max-sm:h-11' })}>See the plans</Link>}
        {onRetry && !limit && !problem.signedOut && <Button size="sm" variant="secondary" className="max-sm:h-11" onClick={onRetry}>Try again</Button>}
        {instead}
      </div>
    </InlineAlert>
  );
}

/** A plain list of short points with one sign in front. */
export function Points({ items, icon, className }: { items: ReactNode[]; icon: ReactNode; className?: string }) {
  return (
    <ul className={cn('space-y-2 text-[14px] leading-relaxed text-ink-2', className)}>
      {items.map((item, i) => (
        <li key={i} className="flex gap-2.5">
          <span aria-hidden="true" className="mt-[3px] shrink-0 [&_svg]:h-4 [&_svg]:w-4">{icon}</span>
          <span className="min-w-0 [overflow-wrap:anywhere]">{item}</span>
        </li>
      ))}
    </ul>
  );
}

/** On the quick versions without AI, the way back. */
export function BackToRive({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="ghost" className="-ml-3 mb-1 print:hidden" onClick={onClick}>
      <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to Rive AI
    </Button>
  );
}
