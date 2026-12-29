'use client';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import {
  LayoutDashboard, Briefcase, Users, BarChart3,
  Rss, Building2, Settings, CreditCard,
  PlusCircle, ChevronRight, LogOut, Brain, ShieldCheck, Mail, Receipt, Megaphone, Radar, ArrowLeftRight,
  CloudUpload, Moon, Sun, ArrowUpRight, Landmark, LockKeyhole, Pause, Play,
  type LucideIcon,
} from 'lucide-react';
import { createClient, getAuthedUserSafe } from '@/lib/supabase/client';
import { cn, getInitials } from '@/lib/utils';
import { resolveRole } from '@/lib/auth/redirect';
import { signOutAndLeave } from '@/lib/auth/sign-out';
import { ADMIN_LOGIN_PATH, ADMIN_VERIFY_PATH } from '@/lib/admin/next';
import { adminDeniedHref, loadProfile } from '@/lib/admin/profile';

// Signed out (or the session ended): the admin's own sign-in, never the public
// /login, and back to the same admin page afterwards.
function signInHref(pathname: string | null): string {
  return `${ADMIN_LOGIN_PATH}?next=${encodeURIComponent(pathname || '/admin')}`;
}
import { setMotionOff, useMotionOff } from '@/lib/motion';
import { useAuthStore } from '@/lib/store';
import { isHardcodedAdmin } from '@/lib/admin-emails';
import { ADMIN_MFA_REQUIRED } from '@/lib/auth/mfa';
import { Logo, LogoMark } from '@/components/brand/Logo';
import { Badge } from '@/components/ui/primitives';
import { buttonVariants } from '@/components/ui/Button';
import { Select } from '@/components/ui/Field';
import { BrandLoader } from '@/components/ui/BrandLoader';

// Admin access is determined solely by the 'role' column in the profiles table.
// To grant admin access, set role = 'admin' directly in the Supabase dashboard.

type NavItem = { href: string; icon: LucideIcon; label: string; group: string; exact?: boolean; indent?: boolean };

// Grouped for the sidebar; the same flat list drives the mobile section picker.
// Every entry has its own icon, so no two rows look alike at a glance.
// Two-factor auth is an account setting, so it lives with the account (sidebar
// footer and mobile account menu), not in this list.
const NAV: NavItem[] = [
  { href: '/admin',               icon: LayoutDashboard, label: 'Overview',        group: '',                exact: true },
  { href: '/admin/jobs',          icon: Briefcase,       label: 'Jobs',            group: 'Jobs and sources'              },
  { href: '/admin/jobs/new',      icon: PlusCircle,      label: 'Post job',        group: 'Jobs and sources', indent: true },
  { href: '/admin/companies',     icon: Building2,       label: 'Companies',       group: 'Jobs and sources'              },
  { href: '/admin/company-import',icon: CloudUpload,     label: 'Bulk import',     group: 'Jobs and sources'              },
  { href: '/admin/ai-discovery',  icon: Brain,           label: 'AI Discovery',    group: 'Jobs and sources'              },
  { href: '/admin/jobspy',        icon: Radar,           label: 'JobSpy',          group: 'Jobs and sources'              },
  { href: '/admin/sources',       icon: Rss,             label: 'Sources',         group: 'Jobs and sources'              },
  { href: '/admin/vc-boards',     icon: Landmark,        label: 'VC boards',       group: 'Jobs and sources'              },
  { href: '/admin/users',         icon: Users,           label: 'Users',           group: 'People'                        },
  { href: '/admin/agents',        icon: Megaphone,       label: 'Agents',          group: 'People'                        },
  { href: '/admin/subscriptions', icon: CreditCard,      label: 'Subscriptions',   group: 'Revenue'                       },
  { href: '/admin/payments',      icon: Receipt,         label: 'Payments',        group: 'Revenue'                       },
  { href: '/admin/analytics',     icon: BarChart3,       label: 'Analytics',       group: 'Revenue'                       },
  { href: '/admin/broadcasts',    icon: Mail,            label: 'Broadcasts',      group: 'System'                        },
  { href: '/admin/audit',         icon: ShieldCheck,     label: 'Audit log',       group: 'System'                        },
  { href: '/admin/settings',      icon: Settings,        label: 'Settings',        group: 'System'                        },
];

const TWO_FACTOR_HREF = ADMIN_VERIFY_PATH;

// Consecutive NAV entries that share a group render under one heading.
const NAV_GROUPS = NAV.reduce<{ label: string; items: NavItem[] }[]>((acc, item) => {
  const last = acc[acc.length - 1];
  if (last && last.label === item.group) last.items.push(item);
  else acc.push({ label: item.group, items: [item] });
  return acc;
}, []);

// Sibling project for the cross-project switcher. Only the NAME is exposed
// client-side (the button label); the sibling's actual admin URL is a
// server-only value read by app/admin/switch/route.ts, so the sibling's admin
// path never lands in this app's public JS bundle. Defaults to TransformCV so
// the toggle works out of the box; override the label with the
// NEXT_PUBLIC_ADMIN_SIBLING_NAME env var, or set it to a single space to hide
// the switcher.
const SIBLING_NAME = (process.env.NEXT_PUBLIC_ADMIN_SIBLING_NAME ?? 'TransformCV').trim();

const noopSubscribe = () => () => {};

const menuSurface =
  'z-[60] min-w-[15rem] overflow-hidden rounded-lg border border-line bg-surface p-1.5 shadow-float animate-fade-in';
const menuItem =
  'flex min-h-11 cursor-pointer select-none items-center gap-3 rounded-md px-3 text-sm text-ink-2 outline-none transition-colors data-[highlighted]:bg-surface-2 data-[highlighted]:text-ink';

// Cross-project switcher. "RiveTalent AI (current)" + a link to /admin/switch,
// a server route that redirects into the sibling project's admin.
function ProjectSwitcher() {
  if (!SIBLING_NAME) return null;
  return (
    <div className="px-3 pt-3">
      <div className="overflow-hidden rounded-md border border-line bg-canvas">
        <div className="flex items-center gap-2 px-3 py-2">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-success" aria-hidden="true" />
          <span className="truncate text-[13px] font-semibold text-ink">RiveTalent AI</span>
          <span className="ml-auto shrink-0 text-xs font-medium text-ink-3">Current</span>
        </div>
        {/* Plain <a>: this hits a server route that 302s to another origin, so
            we want a full navigation, not a client-router push. */}
        <a href="/admin/switch"
          className="flex items-center gap-2 border-t border-line px-3 py-2 text-[13px] font-medium text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink">
          <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Switch to {SIBLING_NAME}
        </a>
      </div>
    </div>
  );
}

// Light/dark switch for the console (the marketing header, which normally
// carries it, does not render on /admin). Rendered after mount because the
// theme is unknown on the server.
function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const isDark = mounted && resolvedTheme === 'dark';
  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      className={cn('grid h-11 w-11 shrink-0 place-items-center rounded-md text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink md:h-9 md:w-9', className)}
    >
      {mounted ? (isDark ? <Sun className="h-[18px] w-[18px]" aria-hidden="true" /> : <Moon className="h-[18px] w-[18px]" aria-hidden="true" />) : <span className="h-[18px] w-[18px]" />}
    </button>
  );
}

// The same switch as a menu row, for the mobile account menu.
function ThemeMenuItem() {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const isDark = mounted && resolvedTheme === 'dark';
  return (
    <DropdownMenu.Item onSelect={() => setTheme(isDark ? 'light' : 'dark')} className={menuItem}>
      {isDark ? <Sun className="h-4 w-4 text-ink-4" aria-hidden="true" /> : <Moon className="h-4 w-4 text-ink-4" aria-hidden="true" />}
      {isDark ? 'Light theme' : 'Dark theme'}
    </DropdownMenu.Item>
  );
}

// The sidebar section list scrolls when the window is short (it does at
// 1440×900). A fade on the bottom edge shows there is more below, so a group
// cut off at the fold never looks complete, and the current section is
// scrolled into view when it sits below the fold.
function SidebarNav({ activeHref, children }: { activeHref?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const [moreBelow, setMoreBelow] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setMoreBelow(el.scrollHeight - el.scrollTop - el.clientHeight > 1);
    update();
    el.addEventListener('scroll', update, { passive: true });
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    ro?.observe(el);
    // The nav box is flex-sized, so also watch its content: a group or badge
    // that renders late changes scrollHeight without resizing the box.
    for (const child of Array.from(el.children)) ro?.observe(child);
    return () => { el.removeEventListener('scroll', update); ro?.disconnect(); };
  }, []);

  useEffect(() => {
    const el = ref.current;
    const row = el?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!el || !row || !el.clientHeight) return; // hidden below md
    const r = row.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    if (r.bottom > box.bottom - 32) el.scrollTop += r.bottom - box.bottom + 48;
    else if (r.top < box.top) el.scrollTop -= box.top - r.top + 12;
  }, [activeHref]);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <nav ref={ref} aria-label="Admin" className="min-h-0 flex-1 overflow-y-auto px-3 pb-4 pt-3">
        {children}
      </nav>
      <div aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-surface to-surface/0 transition-opacity duration-150',
          moreBelow ? 'opacity-100' : 'opacity-0',
        )} />
    </div>
  );
}

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const still = useMotionOff();
  const router   = useRouter();
  // Subscribe to the store (not getState() — that returns the initial null
  // before Zustand persist rehydrates, defeating the optimistic path on cold
  // loads). With the hook, this component re-renders when persist finishes
  // pulling from localStorage and we get the real user.
  const persistedUser = useAuthStore(s => s.user);
  const persistedAdmin = !!(persistedUser?.role === 'admin'
    || persistedUser?.plan === 'admin'
    || isHardcodedAdmin(persistedUser?.email ?? null));

  const [verifiedReady, setVerifiedReady] = useState(false);
  // ready is true as soon as EITHER the persisted user looks like an admin
  // (instant render after rehydration) OR the background check confirms.
  // If the persisted guess is wrong, the background check redirects away.
  const ready = persistedAdmin || verifiedReady;
  const [adminName, setAdminName] = useState(persistedUser?.name ?? persistedUser?.email?.split('@')[0] ?? '');

  useEffect(() => {
    if (!adminName && persistedUser) {
      setAdminName(persistedUser.name ?? persistedUser.email?.split('@')[0] ?? '');
    }
  }, [persistedUser, adminName]);

  useEffect(() => {
    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let profileFetchTries = 0;

    async function check() {
      const supabase = createClient();
      const { user, status } = await getAuthedUserSafe(supabase);

      if (cancelled) return;
      if (status === 'unauthed') { router.replace(signInHref(pathname)); return; }
      if (status === 'transient') {
        // Network blip — retry once after 2s rather than silently giving up.
        // Without this, an offline-flap leaves us stuck on the optimistic
        // path if persistedAdmin was true, or on the spinner if it was false.
        retryTimer = setTimeout(() => { if (!cancelled) check(); }, 2000);
        return;
      }
      if (!user) { router.replace(signInHref(pathname)); return; }

      // Ask the server, not the database directly: only the server can see
      // the private admin email list, so a direct read here would treat an
      // email-listed admin as a member.
      const profile = await loadProfile();

      if (cancelled) return;

      // A failed/timed-out profile fetch is NOT proof the user isn't an
      // admin. For a DB-only admin (role lives in the profiles row, email
      // not in the hardcoded list) resolveRole() falls back to 'user' on a
      // null profile and bounces them to /dashboard — which is exactly the
      // "logged in as admin but landed on the dashboard / session expired"
      // report. Only send to /dashboard once we've POSITIVELY read a
      // non-admin row; on a null fetch with any admin signal, retry instead.
      if (!profile) {
        const persistedRole = useAuthStore.getState().user?.role;
        const looksAdmin = isHardcodedAdmin(user.email) || persistedRole === 'admin';
        if (looksAdmin) {
          if (profileFetchTries < 4) {
            profileFetchTries++;
            retryTimer = setTimeout(() => { if (!cancelled) check(); }, 1500);
          } else {
            // Couldn't confirm via the row after retries, but we have an
            // admin signal — render the panel (admin API routes still
            // enforce requireAdmin server-side) rather than bounce.
            setVerifiedReady(true);
          }
          return;
        }
        // No admin signal anywhere and the server could not say: back to the
        // admin sign-in, which explains and lets the operator try again.
        router.replace(adminDeniedHref(pathname, 'unchecked'));
        return;
      }

      const role = resolveRole({ profileRole: profile.role, email: user.email });
      if (role !== 'admin') {
        // Signed in, but not as an admin: the admin sign-in says so and lets
        // the operator switch accounts. The member dashboard would leave no
        // way back to the admin area.
        router.replace(adminDeniedHref(pathname));
        return;
      }

      // Two-factor gate (when enabled): a confirmed admin must hold a valid
      // email-2FA session cookie before the panel. Ask the server (the cookie
      // is httpOnly, so JS can't read it) and route to the 2FA screen otherwise.
      // The /api/admin/* routes enforce the same gate via requireAdmin.
      if (ADMIN_MFA_REQUIRED) {
        try {
          const r = await fetch('/api/admin/2fa/status');
          const s = await r.json().catch(() => ({}));
          if (cancelled) return;
          if (!s?.verified) { router.replace(`${ADMIN_VERIFY_PATH}?next=${encodeURIComponent(pathname || '/admin')}`); return; }
        } catch { /* network blip — requireAdmin still gates every admin API */ }
      }

      setAdminName(profile.name ?? user.email?.split('@')[0] ?? 'Admin');
      setVerifiedReady(true);
    }
    check();
    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, []);

  if (!ready) {
    return (
      <div className="grid min-h-dvh place-items-center bg-canvas px-6">
        <BrandLoader label="Verifying access…" />
      </div>
    );
  }

  // Longest matching href wins so /admin/jobs/new selects "Post job", not
  // "Jobs"; falls back to Overview.
  const current = NAV.filter(n => (n.exact ? pathname === n.href : pathname === n.href || pathname.startsWith(`${n.href}/`)))
    .sort((a, b) => b.href.length - a.href.length)[0];
  const displayName = adminName || 'Admin';
  const MotionIcon = still ? Play : Pause;
  const motionLabel = still ? 'Play animations' : 'Pause animations';

  return (
    <div className="flex min-h-dvh bg-canvas">
      {/* The site-wide skip link lands before this sidebar; this one jumps
          past it to the page itself. */}
      <a href="#admin-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[9999] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:font-semibold focus:text-white">
        Skip to admin content
      </a>

      {/* Sidebar (md and up): brand, project switcher, grouped sections and
          the signed-in admin. Sticky so it stays put while pages scroll. */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line bg-surface md:flex">
        <div className="flex h-14 shrink-0 items-center border-b border-line px-4">
          <Link href="/admin" className="flex min-w-0 items-center gap-2 rounded-md">
            <Logo className="h-[17px]" />
            <Badge tone="primary" size="sm">Admin</Badge>
          </Link>
        </div>

        <ProjectSwitcher />

        <SidebarNav activeHref={current?.href}>
          {NAV_GROUPS.map((group, gi) => (
            <div key={group.label || 'main'} className={cn(gi > 0 && 'mt-4')}>
              {group.label && (
                <p id={`admin-nav-${gi}`} className="mb-1 px-3 text-xs font-semibold uppercase tracking-[0.1em] text-ink-3">
                  {group.label}
                </p>
              )}
              <ul className="space-y-0.5" aria-labelledby={group.label ? `admin-nav-${gi}` : undefined}>
                {group.items.map(({ href, icon: Icon, label, indent }) => {
                  // Exactly one active row: the longest matching entry
                  // (`current`, below), so /admin/jobs/new highlights
                  // "Post job" without also lighting up "Jobs".
                  const active = current?.href === href;
                  return (
                    <li key={href}>
                      <Link href={href} aria-current={active ? 'page' : undefined} className={cn(
                        'group flex h-8 items-center gap-3 rounded-md px-3 text-[13px] font-medium transition-colors',
                        active
                          ? 'bg-primary-soft font-semibold text-primary-soft-ink'
                          : 'text-ink-2 hover:bg-surface-2 hover:text-ink',
                        indent && 'pl-9',
                      )}>
                        <Icon className={cn(
                          'shrink-0',
                          indent ? 'h-4 w-4' : 'h-[18px] w-[18px]',
                          active ? 'text-primary-ink' : 'text-ink-4 group-hover:text-ink-3',
                        )} aria-hidden="true" />
                        <span className="truncate">{label}</span>
                        {active && <ChevronRight className="ml-auto h-3.5 w-3.5 shrink-0 text-primary-ink" aria-hidden="true" />}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </SidebarNav>

        <div className="shrink-0 border-t border-line p-3">
          <div className="flex items-center gap-3 px-2 py-1.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-navy text-xs font-bold text-white dark:bg-surface-3" aria-hidden="true">
              {getInitials(displayName)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold text-ink">{displayName}</p>
              <p className="truncate text-xs text-ink-4">{persistedUser?.email ?? ''}</p>
            </div>
          </div>
          <Link href={TWO_FACTOR_HREF}
            className="mt-1 flex h-8 w-full items-center gap-2 rounded-md px-3 text-[13px] font-medium text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink">
            <LockKeyhole className="h-4 w-4 text-ink-4" aria-hidden="true" /> Two-factor auth
          </Link>
          <button type="button" onClick={() => setMotionOff(!still)}
            className="mt-0.5 flex h-8 w-full items-center gap-2 rounded-md px-3 text-[13px] font-medium text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink motion-reduce:hidden">
            <MotionIcon className="h-4 w-4 text-ink-4" aria-hidden="true" /> {motionLabel}
          </button>
          <button type="button" onClick={() => void signOutAndLeave(ADMIN_LOGIN_PATH)}
            className="mt-0.5 flex h-8 w-full items-center gap-2 rounded-md px-3 text-[13px] font-medium text-danger-ink transition-colors hover:bg-danger-soft">
            <LogOut className="h-4 w-4" aria-hidden="true" /> Log out
          </button>
        </div>
      </aside>

      {/* Mobile admin bar — a section dropdown (admin-only; this layout is
          already role-gated). One native <select> shows the current section
          and jumps on change, so every admin page is reachable in two taps
          with no sideways scrolling. Pinned to the viewport top (the
          marketing header does not render on /admin); safe-area padding
          keeps it below a notch. */}
      <div className="fixed inset-x-0 top-0 z-30 flex items-center gap-2 border-b border-line bg-surface/95 px-3 pb-2 backdrop-blur md:hidden"
        style={{ paddingTop: 'calc(0.5rem + env(safe-area-inset-top))' }}>
        <Link href="/admin" aria-label="Admin overview" className="grid h-11 w-11 shrink-0 place-items-center rounded-md">
          <LogoMark title="" className="h-6" />
        </Link>
        <Select
          aria-label="Admin section"
          value={current?.href ?? '/admin'}
          onChange={e => router.push(e.target.value)}
          className="min-w-0 flex-1 font-semibold"
        >
          {NAV_GROUPS.map(group => (
            group.label ? (
              <optgroup key={group.label} label={group.label}>
                {group.items.map(({ href, label, indent }) => (
                  <option key={href} value={href}>{indent ? `— ${label}` : label}</option>
                ))}
              </optgroup>
            ) : group.items.map(({ href, label, indent }) => (
              <option key={href} value={href}>{indent ? `— ${label}` : label}</option>
            ))
          ))}
        </Select>
        {SIBLING_NAME && (
          // Icon-only on mobile: a 44px square tap target next to the section
          // dropdown, so the switcher never squeezes the select. The full
          // labelled "Switch to <project>" control lives in the desktop sidebar.
          <a href="/admin/switch" aria-label={`Switch to ${SIBLING_NAME}`} title={`Switch to ${SIBLING_NAME}`}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-md border border-line text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink">
            <ArrowLeftRight className="h-[18px] w-[18px]" aria-hidden="true" />
          </a>
        )}
        <DropdownMenu.Root modal={false}>
          <DropdownMenu.Trigger aria-label="Account menu"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-navy text-xs font-bold text-white dark:bg-surface-3" aria-hidden="true">
              {getInitials(displayName)}
            </span>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content align="end" sideOffset={8} className={cn(menuSurface, 'w-72 p-0')}>
              <div className="border-b border-line bg-surface-2 px-4 py-3">
                <p className="truncate text-sm font-semibold text-ink">{displayName}</p>
                <p className="truncate text-xs text-ink-4">{persistedUser?.email ?? ''}</p>
              </div>
              <div className="p-1.5">
                <DropdownMenu.Item asChild>
                  <Link href="/" className={menuItem}>
                    <ArrowUpRight className="h-4 w-4 text-ink-4" aria-hidden="true" /> Back to site
                  </Link>
                </DropdownMenu.Item>
                <DropdownMenu.Item asChild>
                  <Link href={TWO_FACTOR_HREF} className={menuItem}>
                    <LockKeyhole className="h-4 w-4 text-ink-4" aria-hidden="true" /> Two-factor auth
                  </Link>
                </DropdownMenu.Item>
                <ThemeMenuItem />
                <DropdownMenu.Item onSelect={() => setMotionOff(!still)} className={cn(menuItem, 'motion-reduce:hidden')}>
                  <MotionIcon className="h-4 w-4 text-ink-4" aria-hidden="true" /> {motionLabel}
                </DropdownMenu.Item>
                <DropdownMenu.Separator className="my-1.5 h-px bg-line" />
                <DropdownMenu.Item onSelect={() => void signOutAndLeave(ADMIN_LOGIN_PATH)}
                  className={cn(menuItem, 'text-danger-ink data-[highlighted]:bg-danger-soft data-[highlighted]:text-danger-ink')}>
                  <LogOut className="h-4 w-4" aria-hidden="true" /> Log out
                </DropdownMenu.Item>
              </div>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Desktop top bar: where you are, theme and a way back to the site. */}
        <header className="sticky top-0 z-20 hidden h-14 shrink-0 items-center gap-3 border-b border-line bg-canvas/90 px-6 backdrop-blur md:flex lg:px-8">
          <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
            <ol className="flex min-w-0 items-center gap-1.5 text-[13px]">
              <li className="shrink-0">
                {current?.href === '/admin'
                  ? <span aria-current="page" className="font-semibold text-ink">Admin overview</span>
                  : <Link href="/admin" className="text-ink-3 transition-colors hover:text-ink">Admin</Link>}
              </li>
              {current && current.href !== '/admin' && (
                <>
                  {current.group && (
                    <>
                      <li aria-hidden="true"><ChevronRight className="h-3.5 w-3.5 text-ink-5" /></li>
                      <li className="shrink-0 text-ink-3">{current.group}</li>
                    </>
                  )}
                  <li aria-hidden="true"><ChevronRight className="h-3.5 w-3.5 text-ink-5" /></li>
                  <li aria-current="page" className="truncate font-semibold text-ink">{current.label}</li>
                </>
              )}
            </ol>
          </nav>
          <ThemeToggle />
          <Link href="/" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
            Back to site <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </header>

        {/* Not a <main>: the root layout's <main id="main-content"> already
            wraps this whole shell, and landmarks must not nest. */}
        <div id="admin-content" tabIndex={-1}
          className="min-w-0 flex-1 pt-[calc(3.875rem+env(safe-area-inset-top))] focus:outline-none md:pt-0">
          {children}
        </div>
      </div>
    </div>
  );
}
