'use client';
// components/ui/PWAInstall.tsx
// PWA install prompt — shown ONLY on the landing page (pathname === '/')
// Phones get a card just above the BottomNav (the same offset the toasts
// use); from 768px it is a floating card, bottom right. It layers above the
// page chrome but below sheets, modals and toasts.
// The site has no service worker, so never promise offline use here.
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { X, ArrowDownToLine, Check, Share, SquarePlus } from 'lucide-react';
import { AppIcon } from '@/components/brand/Logo';
import { Button } from '@/components/ui/Button';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function PWAInstall() {
  const pathname = usePathname();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [show, setShow]       = useState(false);
  const [isIOS, setIsIOS]     = useState(false);
  const [installed, setInstalled] = useState(false);
  const [platform, setPlatform]   = useState<'android' | 'ios' | 'desktop' | null>(null);

  useEffect(() => {
    // Only activate on the home page
    if (pathname !== '/') return;

    // Already installed as PWA — do nothing
    if (window.matchMedia('(display-mode: standalone)').matches) {
      setInstalled(true);
      return;
    }
    // User already dismissed
    if (localStorage.getItem('pwa-dismissed')) return;

    const ua        = navigator.userAgent;
    const iosDevice = /iPhone|iPad|iPod/.test(ua) && !(window as any).MSStream;
    const android   = /Android/.test(ua);

    setIsIOS(iosDevice);
    setPlatform(iosDevice ? 'ios' : android ? 'android' : 'desktop');

    if (iosDevice) {
      // iOS Safari cannot fire beforeinstallprompt — show manual instructions
      const t = setTimeout(() => setShow(true), 4000);
      return () => clearTimeout(t);
    }

    // Android / Desktop: capture the native browser prompt event
    const handler = (e: Event) => {
      // Prevent the mini-infobar so we can show our own UI
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      // Show our banner after a short delay so the page has settled
      const t = setTimeout(() => setShow(true), 4000);
      return () => clearTimeout(t);
    };

    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, [pathname]);

  async function handleInstall() {
    if (deferredPrompt) {
      // This is the required call — must happen from a user gesture
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') setInstalled(true);
      setDeferredPrompt(null);
    }
    setShow(false);
  }

  function dismiss() {
    setShow(false);
    localStorage.setItem('pwa-dismissed', '1');
  }

  if (pathname !== '/' || !show || installed) return null;

  return (
    <section
      aria-label="Install RiveTalent AI"
      className="fixed inset-x-4 bottom-[calc(var(--app-bottomnav-h)_+_max(8px,var(--safe-bottom))_+_12px)] z-[70] animate-slide-up motion-reduce:animate-none md:inset-x-auto md:bottom-6 md:right-6 md:w-[23rem]"
    >
      <div className="rounded-lg border border-line bg-surface p-5 text-ink shadow-float">

        {/* Header */}
        <div className="flex items-start gap-3.5">
          <AppIcon className="h-12 w-12 shadow-raised" />
          <div className="min-w-0 flex-1 pt-0.5">
            <p className="text-[15px] font-bold leading-snug tracking-[-0.01em] text-ink">Install RiveTalent AI</p>
            <p className="mt-0.5 text-[13px] text-ink-3">
              {platform === 'ios'     ? 'Add to Home Screen'   :
               platform === 'android' ? 'Add to your Android'  :
                                        'Install desktop app'}
            </p>
          </div>
          <button
            type="button"
            onClick={dismiss}
            className="-mr-2 -mt-2 grid h-11 w-11 shrink-0 place-items-center rounded-md text-ink-4 transition-colors duration-150 hover:bg-surface-2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            aria-label="Dismiss install banner"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="mt-4">
          {isIOS ? (
            <>
              <p className="text-[13px] font-medium text-ink-3">To install on iPhone / iPad:</p>
              <ol className="mt-3 space-y-2.5 rounded-md bg-surface-2 p-3.5">
                {[
                  <>Tap the <strong className="font-semibold text-ink">Share</strong> icon <Share className="mx-0.5 inline h-4 w-4 -translate-y-px text-primary-ink" aria-hidden="true" /> in Safari</>,
                  <>Scroll down and tap <strong className="font-semibold text-ink">Add to Home Screen</strong> <SquarePlus className="mx-0.5 inline h-4 w-4 -translate-y-px text-primary-ink" aria-hidden="true" /></>,
                  <>Tap <strong className="font-semibold text-ink">Add</strong>, and you&apos;re done</>,
                ].map((step, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-[13px] leading-relaxed text-ink-2">
                    <span className="mt-px grid h-5 w-5 shrink-0 place-items-center rounded-full bg-primary-soft text-xs font-bold text-primary-soft-ink tabular" aria-hidden="true">
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </>
          ) : (
            <>
              <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-[13px] text-ink-3">
                {['Instant access', 'Opens in its own window'].map(f => (
                  <li key={f} className="inline-flex items-center gap-1.5">
                    <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                    {f}
                  </li>
                ))}
              </ul>
              <div className="mt-4 grid grid-cols-[auto_1fr] gap-2.5">
                <Button variant="ghost" onClick={dismiss}>Not now</Button>
                <Button onClick={handleInstall}>
                  <ArrowDownToLine className="h-4 w-4" aria-hidden="true" />
                  Install app
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
