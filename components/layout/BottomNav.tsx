'use client';
// components/layout/BottomNav.tsx
//
// The phone tab bar (md:hidden). It is role-aware:
//   visitors  Home · Jobs · Tools · Guides · Log in
//   members   Home (/dashboard) · Jobs · Tools · Applied · Profile
// "Tools" opens a bottom sheet with every career tool, which is the only
// way to reach them on a phone (the member sidebar is hidden below 768px).
//
// It renders on public pages and on the signed-in member pages (member.css
// reserves its footprint there). It stays off the /admin and /agent portals,
// which have their own navigation, and off the auth callback and the
// payment-return screen. Log in and sign up keep it, so a visitor is never
// stuck on a form with no way back.
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  House, BriefcaseBusiness, LayoutGrid, BookOpen, LogIn, ClipboardCheck,
  CircleUserRound, Bookmark, Bell, ArrowRight, X, type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuthStore, useJobsStore } from '@/lib/store';
import { isMemberRoute } from '@/lib/member-routes';
import { buttonVariants } from '@/components/ui/Button';
import { AISpark } from '@/components/ui/primitives';
import {
  CAREER_TOOLS, CAREER_TOOL_PREFIXES, RESOURCE_PREFIXES, matchesAny, matchesPrefix, isTabBarHidden,
} from './nav-config';

const noopSubscribe = () => () => {};


type Tab =
  | { kind: 'link'; href: string; label: string; icon: LucideIcon; match: (p: string) => boolean }
  | { kind: 'tools'; label: string; icon: LucideIcon; match: (p: string) => boolean };

const toolsTab: Tab = {
  kind: 'tools', label: 'Tools', icon: LayoutGrid,
  match: p => matchesAny(p, CAREER_TOOL_PREFIXES),
};

const VISITOR_TABS: Tab[] = [
  { kind: 'link', href: '/',          label: 'Home',   icon: House,             match: p => p === '/' },
  { kind: 'link', href: '/jobs',      label: 'Jobs',   icon: BriefcaseBusiness, match: p => matchesPrefix(p, '/jobs') },
  toolsTab,
  { kind: 'link', href: '/resources', label: 'Guides', icon: BookOpen,          match: p => matchesAny(p, RESOURCE_PREFIXES) },
  { kind: 'link', href: '/login',     label: 'Log in', icon: LogIn,             match: p => matchesAny(p, ['/login', '/register', '/forgot-password', '/reset-password']) },
];

const MEMBER_TABS: Tab[] = [
  { kind: 'link', href: '/dashboard',    label: 'Home',    icon: House,             match: p => matchesPrefix(p, '/dashboard') },
  // Saved jobs live with the jobs: the Saved screen keeps the Jobs tab lit.
  { kind: 'link', href: '/jobs',         label: 'Jobs',    icon: BriefcaseBusiness, match: p => matchesPrefix(p, '/jobs') || matchesPrefix(p, '/saved') },
  toolsTab,
  { kind: 'link', href: '/applications', label: 'Applied', icon: ClipboardCheck,    match: p => matchesPrefix(p, '/applications') },
  { kind: 'link', href: '/profile',      label: 'Profile', icon: CircleUserRound,   match: p => matchesAny(p, ['/profile', '/settings', '/alerts']) },
];

export function BottomNav() {
  const pathname = usePathname() ?? '/';
  // true only on the client; the persisted session is unknown on the server
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const { isLoggedIn } = useAuthStore();
  // The sheet remembers the route it was opened on, so any navigation
  // (a tool link, the back button) closes it without an effect.
  const [toolsOpenAt, setToolsOpenAt] = useState<string | null>(null);
  const toolsOpen = toolsOpenAt === pathname;
  const setToolsOpen = (v: boolean) => setToolsOpenAt(v ? pathname : null);
  // The Tools tab opens the sheet from outside its Dialog.Root, so the sheet
  // hands focus back to it by ref when it closes.
  const toolsTabRef = useRef<HTMLButtonElement>(null);

  // The sheet is phone-only (md:hidden). If the viewport widens past md while
  // it is open (a phone turning to landscape, a tablet rotating), close it:
  // a hidden modal would otherwise keep the page locked and unclickable.
  useEffect(() => {
    if (!toolsOpen) return;
    const wide = window.matchMedia('(min-width: 768px)');
    const onChange = () => { if (wide.matches) setToolsOpenAt(null); };
    wide.addEventListener('change', onChange);
    return () => wide.removeEventListener('change', onChange);
  }, [toolsOpen]);

  if (isTabBarHidden(pathname)) return null;

  // Member pages imply a session, so they render member tabs from the first
  // paint; public pages switch once the persisted session is read.
  const signedIn = isMemberRoute(pathname) || (mounted && isLoggedIn());
  const tabs = signedIn ? MEMBER_TABS : VISITOR_TABS;

  return (
    <>
      <nav
        aria-label="Mobile navigation"
        className="glass-nav fixed bottom-0 left-0 right-0 z-50 grid grid-cols-5 border-t border-line pb-safe print:hidden md:hidden"
      >
        {tabs.map(tab => {
          const active = tab.kind === 'tools' ? toolsOpen || tab.match(pathname) : tab.match(pathname);
          const inner = <TabInner icon={tab.icon} label={tab.label} active={active} />;
          if (tab.kind === 'tools') {
            return (
              <button
                key="tools"
                ref={toolsTabRef}
                type="button"
                onClick={() => setToolsOpen(true)}
                aria-haspopup="dialog"
                aria-expanded={toolsOpen}
                aria-current={tab.match(pathname) ? 'page' : undefined}
                className={cn('bottom-nav-item', active && 'active')}
              >
                {inner}
              </button>
            );
          }
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? 'page' : undefined}
              className={cn('bottom-nav-item', active && 'active')}
            >
              {inner}
            </Link>
          );
        })}
      </nav>

      <ToolsSheet open={toolsOpen} onOpenChange={setToolsOpen} signedIn={signedIn} pathname={pathname} returnFocusRef={toolsTabRef} />
    </>
  );
}

function TabInner({ icon: Icon, label, active }: { icon: LucideIcon; label: string; active: boolean }) {
  return (
    <>
      <span
        className={cn(
          'grid h-7 w-14 place-items-center rounded-full transition-colors duration-200',
          active && 'bg-primary-soft',
        )}
        aria-hidden="true"
      >
        <Icon className="h-[21px] w-[21px]" strokeWidth={active ? 2.2 : 1.8} />
      </span>
      <span className={cn('text-[12px] leading-none', active ? 'font-semibold' : 'font-medium')}>{label}</span>
    </>
  );
}

function ToolsSheet({
  open, onOpenChange, signedIn, pathname, returnFocusRef,
}: { open: boolean; onOpenChange: (v: boolean) => void; signedIn: boolean; pathname: string; returnFocusRef: RefObject<HTMLButtonElement | null> }) {
  const { savedJobIds, closedSaves } = useJobsStore();
  const savedCount = savedJobIds.length - closedSaves.length;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-navy/50 backdrop-blur-[2px] data-[state=open]:animate-fade-in md:hidden" />
        <Dialog.Content
          onCloseAutoFocus={e => { e.preventDefault(); returnFocusRef.current?.focus(); }}
          className="fixed inset-x-0 bottom-0 z-[80] max-h-[88dvh] overflow-y-auto overscroll-contain rounded-t-xl border-t border-line bg-surface pb-safe shadow-float outline-none data-[state=open]:animate-slide-up md:hidden"
        >
          <div className="sticky top-0 z-10 bg-surface/95 px-5 pb-3 pt-2.5 backdrop-blur">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line-strong" aria-hidden="true" />
            <div className="flex items-start justify-between gap-3">
              <div>
                <Dialog.Title className="text-lg font-bold tracking-[-0.01em] text-ink">Career tools</Dialog.Title>
                <Dialog.Description className="mt-0.5 text-sm text-ink-3">
                  {signedIn ? 'Free with your account.' : 'Free with a RiveTalent AI account.'}
                </Dialog.Description>
              </div>
              <Dialog.Close
                aria-label="Close career tools"
                className="-mr-2 grid h-11 w-11 shrink-0 place-items-center rounded-md text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink"
              >
                <X className="h-5 w-5" />
              </Dialog.Close>
            </div>
          </div>

          <ul className="px-3 pb-2">
            {CAREER_TOOLS.map(({ href, label, desc, icon: Icon, ai }) => {
              const current = matchesPrefix(pathname, href);
              return (
                <li key={href}>
                  <Dialog.Close asChild>
                    <Link
                      href={href}
                      aria-current={current ? 'page' : undefined}
                      className={cn(
                        'flex min-h-[64px] items-center gap-3.5 rounded-lg px-2.5 py-2.5 transition-colors active:bg-surface-2',
                        current && 'bg-primary-soft',
                      )}
                    >
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] bg-primary-soft text-primary-ink ring-1 ring-inset ring-primary/10">
                        <Icon className="h-5 w-5" strokeWidth={1.9} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2 text-[15px] font-semibold text-ink">
                          {label}
                          {ai && (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-ai-soft px-1.5 py-0.5 text-[12px] font-bold text-ai-ink">
                              <AISpark className="h-2.5 w-2.5" />AI
                            </span>
                          )}
                        </span>
                        <span className="mt-0.5 block text-[13px] leading-snug text-ink-3">{desc}</span>
                      </span>
                      <ArrowRight className="h-4 w-4 shrink-0 text-ink-4" aria-hidden="true" />
                    </Link>
                  </Dialog.Close>
                </li>
              );
            })}
          </ul>

          <div className="mx-5 border-t border-line pb-5 pt-4">
            {signedIn ? (
              <div className="grid grid-cols-2 gap-2.5">
                <Dialog.Close asChild>
                  <Link href="/saved" className="flex h-12 items-center justify-center gap-2 rounded-md border border-line bg-surface-2 text-sm font-semibold text-ink active:bg-surface-3">
                    <Bookmark className="h-4 w-4 text-primary-ink" aria-hidden="true" />
                    Saved jobs
                    {savedCount > 0 && (
                      <span className="rounded-full bg-primary px-1.5 py-0.5 text-[12px] font-bold leading-none text-white tabular-nums">
                        {savedCount > 99 ? '99+' : savedCount}
                      </span>
                    )}
                  </Link>
                </Dialog.Close>
                <Dialog.Close asChild>
                  <Link href="/alerts" className="flex h-12 items-center justify-center gap-2 rounded-md border border-line bg-surface-2 text-sm font-semibold text-ink active:bg-surface-3">
                    <Bell className="h-4 w-4 text-primary-ink" aria-hidden="true" />
                    Job alerts
                  </Link>
                </Dialog.Close>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <Dialog.Close asChild>
                  <Link href="/login" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>Log in</Link>
                </Dialog.Close>
                <Dialog.Close asChild>
                  <Link href="/register" className={buttonVariants({ variant: 'primary', size: 'lg' })}>Create account</Link>
                </Dialog.Close>
              </div>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
