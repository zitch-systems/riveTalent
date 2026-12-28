'use client';
// components/ui/Modal.tsx — Custom modal (not Radix Dialog, so no DialogTitle warning)
//
// Design: a surface panel (rounded-xl, shadow-float) over a navy scrim. On
// phones it rises from the bottom edge as a sheet; from 640px up it is a
// centred dialog. Content brings its own heading; ModalTitle and
// ModalDescription give it the design-system type styles.
import { usePathname } from 'next/navigation';
import { createContext, useContext, useState, useCallback, useEffect, useRef, ReactNode, type HTMLAttributes } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ModalContextType {
  open: (content: ReactNode, opts?: { wide?: boolean; title?: string }) => void;
  close: () => void;
}

const ModalContext = createContext<ModalContextType>({ open: () => {}, close: () => {} });
export function useModal() { return useContext(ModalContext); }

// Singleton service for imperative usage: modalService.open(<Component />)
let _open: ModalContextType['open'] = () => {};
let _close: ModalContextType['close'] = () => {};
export const modalService = {
  open: (c: ReactNode, o?: { wide?: boolean; title?: string }) => _open(c, o),
  close: () => _close(),
};

/** Heading for modal content (type style only; the dialog finds it for its accessible name). */
export function ModalTitle({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return <h2 className={cn('text-[22px] font-extrabold leading-tight tracking-[-0.02em] text-ink', className)} {...props} />;
}

/** One or two sentences under a ModalTitle. */
export function ModalDescription({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('mt-2 text-[15px] leading-relaxed text-ink-3', className)} {...props} />;
}

export function ModalRoot() {
  const [state, setState] = useState<{ content: ReactNode; wide: boolean; title?: string } | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousBodyOverflow = useRef<string | null>(null);

  const open = useCallback((content: ReactNode, opts: { wide?: boolean; title?: string } = {}) => {
    setState({ content, wide: opts.wide ?? false, title: opts.title });
    if (previousBodyOverflow.current === null) {
      previousBodyOverflow.current = document.body.style.overflow;
    }
    document.body.style.overflow = 'hidden';
  }, []);

  const close = useCallback(() => {
    setState(null);
    if (previousBodyOverflow.current !== null) {
      document.body.style.overflow = previousBodyOverflow.current;
      previousBodyOverflow.current = null;
    }
  }, []);

  // A route change or hot reload can unmount the root while a modal is open.
  // Always release the body lock in that case, preserving any pre-existing
  // overflow style instead of leaving the page frozen after the modal closes.
  useEffect(() => () => {
    if (previousBodyOverflow.current !== null) {
      document.body.style.overflow = previousBodyOverflow.current;
      previousBodyOverflow.current = null;
    }
  }, []);

  // The dialog belongs to the page it was opened on. Without this, the
  // browser's Back button changes the page underneath and leaves it open.
  const pathname = usePathname();
  useEffect(() => close, [pathname, close]);

  // Focus management + keyboard handling while open:
  //   * move focus into the dialog on open (the panel is tabIndex=-1),
  //   * close on Escape,
  //   * trap Tab so keyboard users can't wander onto the page behind the
  //     aria-hidden backdrop,
  //   * restore focus to whatever was focused before, on close.
  useEffect(() => {
    if (!state) return;
    const panel = panelRef.current;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    panel?.focus();

    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { close(); return; }
      if (e.key !== 'Tab' || !panel) return;
      const focusable = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter(el => el.offsetParent !== null);
      if (focusable.length === 0) { e.preventDefault(); panel.focus(); return; }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === panel)) {
        e.preventDefault(); last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault(); first.focus();
      }
    };
    window.addEventListener('keydown', handler);
    return () => {
      window.removeEventListener('keydown', handler);
      // Return focus to the trigger (or wherever it was) on close.
      previouslyFocused?.focus?.();
    };
  }, [state, close]);

  // Accessible name when no explicit title was passed: label the dialog by
  // the first heading in its content (e.g. "Log in to Apply"), so screen
  // readers announce what the dialog is about rather than just "dialog".
  useEffect(() => {
    if (!state || state.title) return;
    const dialog = dialogRef.current;
    const heading = panelRef.current?.querySelector<HTMLElement>('h1, h2, h3');
    if (!dialog || !heading) return;
    if (!heading.id) heading.id = 'modal-content-title';
    const labelId = heading.id;
    dialog.setAttribute('aria-labelledby', labelId);
    // Only undo our own label: if the next modal passes a title, React has
    // already pointed aria-labelledby at it by the time this cleanup runs.
    return () => {
      if (dialog.getAttribute('aria-labelledby') === labelId) dialog.removeAttribute('aria-labelledby');
    };
  }, [state]);

  // Wire the module-scope modalService refs to the live callbacks AFTER
  // the render commits. Doing this during render was the
  // react-hooks/globals lint error in eslint-config-next 16 — it's a
  // genuine anti-pattern even outside React Compiler. On unmount,
  // restore the no-op fallbacks so a stray modalService.open() in a
  // race condition doesn't call into stale state setters.
  useEffect(() => {
    _open = open;
    _close = close;
    return () => {
      _open = () => {};
      _close = () => {};
    };
  }, [open, close]);

  if (!state) return null;

  const modalId = 'modal-title';

  return (
    <ModalContext.Provider value={{ open, close }}>
      {/* Backdrop */}
      <div
        role="presentation"
        onClick={close}
        className="fixed inset-0 z-[400] bg-navy/55 backdrop-blur-[3px] animate-fade-in dark:bg-black/65"
        aria-hidden="true"
      />
      {/* Panel — uses role=dialog with proper aria labels */}
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={state.title ? modalId : undefined}
        className="pointer-events-none fixed inset-0 z-[401] flex items-end justify-center sm:items-center sm:p-6"
      >
        <div ref={panelRef} tabIndex={-1} className={cn(
          'pointer-events-auto relative w-full overflow-y-auto overscroll-contain touch-pan-y outline-none',
          'border border-line bg-surface text-ink shadow-float',
          // Phones: a bottom sheet clear of the home indicator.
          'max-h-[92dvh] rounded-t-xl border-b-0 pb-[env(safe-area-inset-bottom)] animate-slide-up',
          // 640px+: a centred dialog.
          'sm:max-h-[90dvh] sm:rounded-xl sm:border-b sm:pb-0 sm:animate-modal-in',
          state.wide ? 'sm:max-w-2xl' : 'sm:max-w-lg'
        )}>
          {/* The explicit title names the dialog for screen readers. */}
          {state.title && (
            <h2 id={modalId} className="sr-only">{state.title}</h2>
          )}

          {/* Close button */}
          <button
            type="button"
            onClick={close}
            aria-label="Close dialog"
            className="absolute right-3 top-3 z-10 grid h-11 w-11 place-items-center rounded-full bg-surface/80 text-ink-3 backdrop-blur transition-colors duration-150 hover:bg-surface-2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>

          {state.content}
        </div>
      </div>
    </ModalContext.Provider>
  );
}
