'use client';
// components/layout/Header.tsx
//
// Pure UI: top bar, nav links, AI tools menu, theme toggle, user menu and the
// mobile menu. All auth-sync side effects (validating the Supabase session,
// listening for TOKEN_REFRESHED / SIGNED_OUT, fetching the profile row,
// writing into useAuthStore) live in components/providers/AuthSyncProvider.tsx
// and run exactly once per session. The Header just subscribes to Zustand for
// `user / isLoggedIn / isAdmin / hydrated` and renders.
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useTheme } from 'next-themes';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import {
  Sun, Moon, LogOut, User, LayoutDashboard, ClipboardList, Settings, CreditCard, Zap, ChevronDown,
  Megaphone, FileText, FileSignature, Video, Target, Lightbulb, ArrowRight, X, Menu,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useAuthStore, useUIStore } from '@/lib/store';
import { PLAN_PRICE } from '@/lib/plan-display';
import { cn } from '@/lib/utils';
import { isMemberRoute } from '@/lib/member-routes';
import { Logo } from '@/components/brand/Logo';
import { buttonVariants } from '@/components/ui/Button';
import { AISpark } from '@/components/ui/primitives';

// Surfacing the high-value SEO hub pages (Salary Guide, Resources) in the
// primary nav gives them a sitewide internal link from a prominent,
// crawler-visible position, and helps users discover them.
const NAV_LINKS = [
  { href: '/jobs',         label: 'Find jobs'    },
  { href: '/salary-guide', label: 'Salary guide' },
  { href: '/resources',    label: 'Resources'    },
  { href: '/pricing',      label: 'Pricing'      },
];

// Career tools. Only features backed by an AI endpoint carry the AI flag
// (interview prep: /api/ai/interview-prep). Job Match, the mock interview and
// the cover-letter generator currently score locally, so their copy describes
// what they do without claiming AI.
const noopSubscribe = () => () => {};

const CAREER_TOOLS = [
  { href: '/match',          label: 'Job Match',      desc: 'Compare your skills with any job description', icon: Target,        ai: false },
  { href: '/cv',             label: 'CV Builder',     desc: 'An ATS-ready CV with a live score',            icon: FileText,      ai: false },
  { href: '/cover-letters',  label: 'Cover Letters',  desc: 'A tailored first draft in seconds',            icon: FileSignature, ai: false },
  { href: '/interview',      label: 'AI Interview',   desc: 'Timed mock interviews with instant feedback',  icon: Video,         ai: false },
  { href: '/interview-prep', label: 'Interview Prep', desc: 'Role-specific questions and talking points',   icon: Lightbulb,     ai: true  },
];

const MORE_LINKS = [
  { href: '/how-it-works',  label: 'How it works' },
  { href: '/for-employers', label: 'For employers' },
  { href: '/about',         label: 'About' },
  { href: '/faq',           label: 'FAQ' },
];

function getInitials(name: string) {
  const words = name.trim().split(/\s+/);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

const menuSurface =
  'z-[60] min-w-[16rem] overflow-hidden rounded-lg border border-line bg-surface p-1.5 shadow-float animate-fade-in';
const menuItem =
  'flex cursor-pointer select-none items-center gap-3 rounded-md px-3 py-2.5 text-sm text-ink-2 outline-none transition-colors data-[highlighted]:bg-surface-2 data-[highlighted]:text-ink';

export function Header() {
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  // true only on the client, without a post-mount re-render (theme and auth state live client-side)
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const [scrolled, setScrolled] = useState(false);
  const mobileMenuRef = useRef<HTMLDivElement>(null);

  const { mobileMenuOpen, setMobileMenuOpen } = useUIStore();
  const { user, isLoggedIn, isAdmin, isAgent, setUser, hydrated } = useAuthStore();

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 8);
    fn();
    window.addEventListener('scroll', fn, { passive: true });
    return () => window.removeEventListener('scroll', fn);
  }, []);

  // Close the mobile menu whenever the route changes. setMobileMenuOpen
  // is a stable Zustand setter so including it in deps doesn't add any
  // extra re-runs; it just clears the exhaustive-deps warning.
  useEffect(() => { setMobileMenuOpen(false); }, [pathname, setMobileMenuOpen]);

  // A closed menu stays in the DOM for its transition; `inert` keeps its
  // links out of the tab order and away from screen readers meanwhile.
  useEffect(() => {
    if (mobileMenuRef.current) mobileMenuRef.current.inert = !mobileMenuOpen;
  }, [mobileMenuOpen]);

  // Escape closes the mobile menu.
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMobileMenuOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileMenuOpen, setMobileMenuOpen]);

  async function handleLogout() {
    setUser(null);
    // Clear ALL persisted auth: Zustand + Supabase session tokens
    try {
      Object.keys(localStorage).forEach(k => {
        if (k.startsWith('sb-') || k.startsWith('supabase') || k.startsWith('rj44')) {
          localStorage.removeItem(k);
        }
      });
    } catch {}
    try { await createClient().auth.signOut(); } catch {}
    window.location.replace('/');
  }

  const planLabel = user?.plan === 'daily' ? 'Day Pass' :
                    user?.plan === 'pro'   ? 'Pro' :
                    user?.plan === 'admin' ? 'Admin' : 'Free';

  // Signed-in member routes render the MemberShell top bar instead of the
  // marketing header. Guard placed after all hooks so hook order is stable.
  // The /admin portal is likewise chromeless: its sidebar owns the full
  // viewport, so the marketing header must not stack above it.
  if (isMemberRoute(pathname) || pathname.startsWith('/admin')) return null;

  const isDark = mounted && resolvedTheme === 'dark';
  const signedIn = mounted && isLoggedIn();
  const accountLinks = [
    { href: '/dashboard',    icon: LayoutDashboard, label: 'Dashboard' },
    { href: '/applications', icon: ClipboardList,   label: 'My applications' },
    // Settings merged into /profile (the route redirects there)
    { href: '/profile',      icon: User,            label: 'Profile & settings' },
    { href: '/pricing',      icon: CreditCard,      label: 'Plans & billing' },
    // Gate role-specific links on `hydrated` (a confirmed live session):
    // otherwise persisted state from a previous login can briefly flash a
    // link to the wrong user.
    ...(hydrated && isAgent() ? [{ href: '/agent', icon: Megaphone, label: 'Agent portal' }] : []),
    ...(hydrated && isAdmin() ? [{ href: '/admin', icon: Settings,  label: 'Admin panel' }] : []),
  ];

  return (
    <header className={cn(
      // app-header (globals.css) = top:0 + height 68px + padding-top:
      // env(safe-area-inset-top), so the bar's translucent background fills
      // the notch area while its content stays below the status bar.
      'app-header glass-nav fixed left-0 right-0 z-50 border-b transition-[border-color,box-shadow] duration-200',
      scrolled || mobileMenuOpen ? 'border-line shadow-[0_1px_12px_rgba(15,30,56,0.06)]' : 'border-transparent',
    )}>
      <div className="mx-auto flex h-full max-w-[1280px] items-center gap-3 px-4 sm:px-6 lg:px-8">

        <Link href="/" aria-label="RiveTalent AI home" className="-ml-1 flex shrink-0 items-center rounded-md p-1 transition-opacity hover:opacity-85">
          <Logo title="" className="h-[22px] sm:h-[24px]" />
        </Link>

        {/* Desktop nav */}
        <nav aria-label="Main" className="ml-6 hidden items-center gap-0.5 lg:flex">
          <NavLink href="/jobs" active={pathname.startsWith('/jobs')}>Find jobs</NavLink>

          <DropdownMenu.Root modal={false}>
            <DropdownMenu.Trigger className="group inline-flex h-10 items-center gap-1.5 rounded-md px-3 text-sm font-medium text-ink-3 outline-none transition-colors hover:text-ink focus-visible:ring-2 focus-visible:ring-primary data-[state=open]:text-ink">
              Career tools
              <ChevronDown className="h-3.5 w-3.5 transition-transform group-data-[state=open]:rotate-180" />
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content align="start" sideOffset={10} className={cn(menuSurface, 'w-[22rem] p-2')}>
                {CAREER_TOOLS.map(({ href, label, desc, icon: Icon, ai }) => (
                  <DropdownMenu.Item key={href} asChild>
                    <Link href={href} className={cn(menuItem, 'items-start py-3')}>
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-primary-soft text-primary-ink">
                        <Icon className="h-[18px] w-[18px]" strokeWidth={1.9} />
                      </span>
                      <span className="min-w-0">
                        <span className="flex items-center gap-2 font-semibold text-ink">
                          {label}
                          {ai && <span className="inline-flex items-center gap-0.5 rounded-full bg-ai-soft px-1.5 py-0.5 text-[10px] font-bold text-ai-ink"><AISpark className="h-2.5 w-2.5" />AI</span>}
                        </span>
                        <span className="mt-0.5 block text-[13px] leading-snug text-ink-3">{desc}</span>
                      </span>
                    </Link>
                  </DropdownMenu.Item>
                ))}
                <div className="mx-1 mt-1 flex items-center justify-between gap-3 rounded-md bg-surface-2 px-3 py-2.5 text-[13px] text-ink-3">
                  Free with an account
                  <Link href="/register" className="inline-flex items-center gap-1 font-semibold text-primary-ink hover:underline">
                    Get started <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>

          {NAV_LINKS.slice(1).map(link => (
            <NavLink key={link.href} href={link.href} active={pathname.startsWith(link.href)}>{link.label}</NavLink>
          ))}
        </nav>

        {/* Right actions */}
        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <Link href="/for-employers" className="hidden h-10 items-center rounded-md px-3 text-sm font-medium text-ink-3 transition-colors hover:text-ink xl:inline-flex">
            For employers
          </Link>

          {/* Theme toggle (rendered after mount: the theme is unknown on the server) */}
          <button
            type="button"
            onClick={() => setTheme(isDark ? 'light' : 'dark')}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            className="grid h-11 w-11 place-items-center rounded-md text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink"
          >
            {mounted ? (isDark ? <Sun className="h-[19px] w-[19px]" /> : <Moon className="h-[19px] w-[19px]" />) : <span className="h-[19px] w-[19px]" />}
          </button>

          {mounted && (signedIn ? (
            <DropdownMenu.Root modal={false}>
              <DropdownMenu.Trigger
                aria-label="Account menu"
                className="group hidden items-center gap-1.5 rounded-full p-1 pr-2 outline-none transition-colors hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-primary md:flex"
              >
                <span className="grid h-8 w-8 place-items-center rounded-full bg-navy text-xs font-bold text-white ring-2 ring-primary/25 dark:bg-brand-600">
                  {getInitials(user?.name ?? user?.email ?? 'U')}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-ink-4 transition-transform group-data-[state=open]:rotate-180" />
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content align="end" sideOffset={10} className={cn(menuSurface, 'w-72 p-0')}>
                  <div className="flex items-center gap-3 border-b border-line bg-surface-2 p-4">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-navy text-sm font-bold text-white dark:bg-brand-600">
                      {getInitials(user?.name ?? user?.email ?? 'U')}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">{user?.name}</p>
                      <p className="truncate text-xs text-ink-4">{user?.email}</p>
                      {hydrated && (
                        <span className={cn(
                          'mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide',
                          user?.plan === 'free' ? 'bg-surface-3 text-ink-3' : 'bg-primary-soft text-primary-soft-ink',
                        )}>
                          {planLabel}
                        </span>
                      )}
                    </div>
                  </div>

                  {user?.plan === 'free' && (
                    <DropdownMenu.Item asChild>
                      <Link href="/pricing" className="flex items-center gap-2 border-b border-line bg-primary-soft px-4 py-3 text-sm font-semibold text-primary-soft-ink outline-none data-[highlighted]:bg-brand-100 dark:data-[highlighted]:bg-night-600">
                        <Zap className="h-4 w-4" />
                        Unlock apply links from {PLAN_PRICE.dayPass}
                      </Link>
                    </DropdownMenu.Item>
                  )}

                  <div className="p-1.5">
                    {accountLinks.map(({ href, icon: Icon, label }) => (
                      <DropdownMenu.Item key={href} asChild>
                        <Link href={href} className={menuItem}>
                          <Icon className="h-4 w-4 text-ink-4" />
                          {label}
                        </Link>
                      </DropdownMenu.Item>
                    ))}
                    <DropdownMenu.Separator className="my-1.5 h-px bg-line" />
                    <DropdownMenu.Item onSelect={handleLogout} className={cn(menuItem, 'text-danger-ink data-[highlighted]:bg-danger-soft data-[highlighted]:text-danger-ink')}>
                      <LogOut className="h-4 w-4" /> Log out
                    </DropdownMenu.Item>
                  </div>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          ) : (
            <div className="hidden items-center gap-2 md:flex">
              <Link href="/login" className={buttonVariants({ variant: 'ghost', size: 'sm', className: 'h-10 px-4' })}>
                Log in
              </Link>
              <Link href="/register" className={buttonVariants({ variant: 'primary', size: 'sm', className: 'h-10 px-4' })}>
                Get started free
              </Link>
            </div>
          ))}

          {/* Mobile menu button: a 44px tap target */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-menu"
            className="grid h-11 w-11 place-items-center rounded-md border border-line text-ink-2 transition-colors hover:bg-surface-2 lg:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile menu. app-menu-top pins it directly under the safe-area-aware
          header; it scrolls on its own when taller than the viewport. */}
      <div
        id="mobile-menu"
        ref={mobileMenuRef}
        className={cn(
          'app-menu-top fixed inset-x-0 bottom-0 z-40 overflow-y-auto overscroll-contain border-t border-line bg-canvas transition-[opacity,transform] duration-200 ease-out lg:hidden',
          mobileMenuOpen ? 'translate-y-0 opacity-100' : 'pointer-events-none -translate-y-2 opacity-0',
        )}
      >
        <div className="mx-auto max-w-lg px-5 pb-28 pt-5">
          <nav aria-label="Mobile" className="flex flex-col">
            {NAV_LINKS.map(link => (
              <Link
                key={link.href}
                href={link.href}
                aria-current={pathname.startsWith(link.href) ? 'page' : undefined}
                className={cn(
                  'flex items-center justify-between border-b border-line py-4 text-lg font-semibold tracking-[-0.01em]',
                  pathname.startsWith(link.href) ? 'text-primary-ink' : 'text-ink',
                )}
              >
                {link.label}
                <ArrowRight className="h-4 w-4 text-ink-5" />
              </Link>
            ))}
          </nav>

          <p className="mt-7 text-xs font-bold uppercase tracking-[0.14em] text-ink-4">Career tools</p>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            {CAREER_TOOLS.slice(0, 4).map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} className="flex flex-col gap-2.5 rounded-lg border border-line bg-surface p-3.5 text-sm font-semibold text-ink shadow-xs active:bg-surface-2">
                <span className="grid h-9 w-9 place-items-center rounded-[10px] bg-primary-soft text-primary-ink">
                  <Icon className="h-[18px] w-[18px]" strokeWidth={1.9} />
                </span>
                {label}
              </Link>
            ))}
          </div>

          <div className="mt-7 flex flex-wrap gap-x-5 gap-y-3 text-[15px] text-ink-3">
            {MORE_LINKS.map(l => (
              <Link key={l.href} href={l.href} className="py-1 hover:text-ink">{l.label}</Link>
            ))}
          </div>

          <div className="mt-8 grid grid-cols-2 gap-2.5">
            {signedIn ? (
              <>
                <Link href="/dashboard" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>Dashboard</Link>
                <button type="button" onClick={handleLogout} className={buttonVariants({ variant: 'navy', size: 'lg' })}>Log out</button>
              </>
            ) : (
              <>
                <Link href="/login" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>Log in</Link>
                <Link href="/register" className={buttonVariants({ variant: 'primary', size: 'lg' })}>Get started</Link>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

function NavLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'relative inline-flex h-10 items-center rounded-md px-3 text-sm font-medium transition-colors',
        active ? 'text-ink' : 'text-ink-3 hover:text-ink',
      )}
    >
      {children}
      {active && <span className="absolute inset-x-3 -bottom-[13px] h-[2px] rounded-full bg-primary" aria-hidden="true" />}
    </Link>
  );
}
