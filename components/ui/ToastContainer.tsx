'use client';
// components/ui/ToastContainer.tsx
// Renders the toast queue from useUIStore (toast() / addToast / removeToast).
// Each status pairs its colour with an icon and a screen-reader word, so
// colour is never the only signal.
//
// Announcements: errors sit in a role="alert" list (assertive), every other
// type in a role="status" list (polite). Both lists stay mounted, so screen
// readers are already watching them when a toast arrives.
//
// Timing: the store schedules each toast's removal and is left as it is.
// When the store drops a toast, this component can hold it on screen a
// little longer:
//   * while the pointer is over the stack or focus is inside it, and for
//     RESUME_MS after both leave, so nothing vanishes mid-read or under a
//     click on Dismiss;
//   * errors stay at least ERROR_MIN_MS from when they appeared, every other
//     toast at least MIN_MS.
// Dismiss always removes a toast at once. The stack is in order of
// appearance, so a toast keeps its place when the store hands it over.
import { useEffect, useRef, useState } from 'react';
import { useUIStore } from '@/lib/store';
import { cn } from '@/lib/utils';
import { X, CircleCheck, CircleAlert, Info, TriangleAlert, type LucideIcon } from 'lucide-react';
import type { Toast } from '@/lib/types';

const TONES: Record<Toast['type'], { icon: LucideIcon; tile: string; label: string }> = {
  success: { icon: CircleCheck,   tile: 'bg-success-soft text-success-ink', label: 'Success' },
  error:   { icon: CircleAlert,   tile: 'bg-danger-soft text-danger-ink',   label: 'Error' },
  info:    { icon: Info,          tile: 'bg-primary-soft text-primary-ink', label: 'Info' },
  warning: { icon: TriangleAlert, tile: 'bg-warning-soft text-warning-ink', label: 'Warning' },
};

/** Errors stay on screen at least this long, whatever shorter duration the caller passed. */
const ERROR_MIN_MS = 10_000;
/** Every other toast stays on screen at least this long. */
const MIN_MS = 6_000;
/** Held toasts wait this long after the pointer and focus leave the stack. */
const RESUME_MS = 2_000;

type Held = { toast: Toast; until: number; appeared: number };

/** True while a pointer is over a toast or focus is inside the stack. */
function isInUse(stack: HTMLElement | null) {
  return !!stack && (stack.matches(':hover') || stack.contains(document.activeElement));
}

export function ToastContainer() {
  const { toasts, removeToast } = useUIStore();
  // Toasts the store has already removed that stay on screen for now.
  const [held, setHeld] = useState<Held[]>([]);
  // When each toast still in the store appeared, for ordering the stack.
  const [liveSince, setLiveSince] = useState<Record<string, number>>({});
  const stackRef = useRef<HTMLDivElement>(null);
  const firstSeen = useRef(new Map<string, number>());
  const dismissed = useRef(new Set<string>());
  const lastInUse = useRef(0);

  // Watch the store: note when each toast appears, and decide whether a toast
  // the store removes should stay up a while longer.
  useEffect(() => {
    const seen = firstSeen.current;
    const mountedAt = Date.now();
    for (const t of useUIStore.getState().toasts) if (!seen.has(t.id)) seen.set(t.id, mountedAt);

    return useUIStore.subscribe((state, prev) => {
      if (state.toasts === prev.toasts) return;
      const now = Date.now();
      for (const t of state.toasts) if (!seen.has(t.id)) seen.set(t.id, now);
      const since: Record<string, number> = {};
      for (const t of state.toasts) since[t.id] = seen.get(t.id) ?? now;
      setLiveSince(since);
      const live = new Set(state.toasts.map(t => t.id));
      const keep: Held[] = [];
      for (const t of prev.toasts) {
        if (live.has(t.id)) continue;
        const appeared = seen.get(t.id) ?? now;
        seen.delete(t.id);
        if (dismissed.current.delete(t.id)) continue; // closed by the person
        const until = appeared + (t.type === 'error' ? ERROR_MIN_MS : MIN_MS);
        const inUse = isInUse(stackRef.current);
        if (inUse) lastInUse.current = now;
        if (inUse || until > now) keep.push({ toast: t, until, appeared });
      }
      if (keep.length) setHeld(h => [...h, ...keep]);
    });
  }, []);

  // While anything is held, check a few times a second whether it may go.
  const hasHeld = held.length > 0;
  useEffect(() => {
    if (!hasHeld) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      if (isInUse(stackRef.current)) { lastInUse.current = now; return; }
      if (now - lastInUse.current < RESUME_MS) return;
      setHeld(h => {
        const next = h.filter(x => x.until > now);
        return next.length === h.length ? h : next;
      });
    }, 250);
    return () => window.clearInterval(timer);
  }, [hasHeld]);

  function dismiss(id: string) {
    if (held.some(h => h.toast.id === id)) {
      setHeld(h => h.filter(x => x.toast.id !== id));
    } else {
      dismissed.current.add(id);
      removeToast(id);
    }
  }

  // Oldest first; the stack grows upwards. A toast that is not in
  // `liveSince` yet has only just arrived, so it counts as the newest (before
  // the first store change after mount, those are the toasts that were
  // already up, and the stable sort keeps their order).
  const shown = [
    ...held.map(h => ({ toast: h.toast, at: h.appeared })),
    ...toasts.map(t => ({ toast: t, at: liveSince[t.id] ?? Number.POSITIVE_INFINITY })),
  ].sort((a, b) => a.at - b.at).map(x => x.toast);
  const errors = shown.filter(t => t.type === 'error');
  const others = shown.filter(t => t.type !== 'error');

  const renderToast = (t: Toast) => {
    const tone = TONES[t.type] ?? TONES.info;
    const Icon = tone.icon;
    return (
      <div
        key={t.id}
        className="pointer-events-auto flex items-start gap-3 rounded-lg border border-line bg-surface py-2.5 pl-3 pr-1.5 text-ink shadow-float animate-toast-in motion-reduce:animate-none dark:bg-surface-2"
      >
        <span className={cn('mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-[9px]', tone.tile)} aria-hidden="true">
          <Icon className="h-[18px] w-[18px]" strokeWidth={2} />
        </span>
        <p className="min-w-0 flex-1 self-center py-1 text-[14px] font-medium leading-snug text-ink">
          <span className="sr-only">{tone.label}: </span>
          {t.message}
        </p>
        <button
          type="button"
          onClick={() => dismiss(t.id)}
          aria-label="Dismiss notification"
          className="-my-1 grid h-11 w-11 shrink-0 place-items-center rounded-md text-ink-4 transition-colors duration-150 hover:bg-surface-2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:hover:bg-surface-3"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    );
  };

  return (
    <div
      ref={stackRef}
      className={cn(
        'pointer-events-none fixed inset-x-0 z-[500] mx-auto flex w-full max-w-[420px] flex-col-reverse px-4',
        // Phones: sit above the BottomNav and the home indicator. From 768px: 24px off the bottom edge.
        'bottom-[calc(var(--app-bottomnav-h)_+_max(8px,var(--safe-bottom))_+_12px)] md:bottom-6',
        // An empty list takes no space, so only space the two lists when both have toasts.
        errors.length > 0 && others.length > 0 && 'gap-2.5',
      )}
    >
      <div role="alert" aria-live="assertive" aria-atomic="false" className="flex flex-col-reverse gap-2.5">
        {errors.map(renderToast)}
      </div>
      <div role="status" aria-live="polite" aria-atomic="false" className="flex flex-col-reverse gap-2.5">
        {others.map(renderToast)}
      </div>
    </div>
  );
}
