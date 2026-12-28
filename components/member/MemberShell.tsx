'use client';
// components/member/MemberShell.tsx
//
// The signed-in chrome: a sticky top bar (brand · global search · theme
// toggle · notification bell · account) and a left sidebar nav. Wraps every
// route under app/(member)/. Mirrors components/layout/Header for theme +
// sign-out behaviour so the two shells stay consistent.
//
// Widths: ≥901px vertical sidebar; 768–900px the sidebar becomes a
// horizontal rail under the top bar; <768px it is hidden and the shared
// BottomNav is the navigation (see app/member.css).
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { useTheme } from 'next-themes';
import {
  LayoutDashboard, Search, Bookmark, ClipboardList, User, Bell, LogOut, Sun, Moon, Zap,
  type LucideIcon,
} from 'lucide-react';
import { signOutAndLeave } from '@/lib/auth/sign-out';
import { useAuthStore, useJobsStore } from '@/lib/store';
import { cn } from '@/lib/utils';
import { PLAN_PRICE, DAY_PASS_APPLICATIONS } from '@/lib/plan-display';
import { Logo, LogoMark } from '@/components/brand/Logo';
import { AIBadge, Badge, Container, InlineAlert } from '@/components/ui/primitives';
import { CAREER_TOOLS } from '@/components/layout/nav-config';

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
  /** Model-backed tools only (Interview Prep): shows the AI chip. */
  ai?: boolean;
};

// Sidebar order for the career tools: the original four, then Interview Prep.
// Labels, icons and the AI flag come from the shared nav config so the
// sidebar, header menus and the phone Tools sheet always agree.
const TOOL_ORDER = ['/cv', '/cover-letters', '/interview', '/match', '/interview-prep'];
const TOOLS: NavItem[] = TOOL_ORDER
  .map(href => CAREER_TOOLS.find(t => t.href === href))
  .filter((t): t is (typeof CAREER_TOOLS)[number] => !!t)
  .map(({ href, label, icon, ai }) => ({ href, label, icon, ai }));

function getInitials(name: string) {
  const words = name.trim().split(/\s+/);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export function MemberShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const { user, hydrated } = useAuthStore();
  const { applications, savedJobIds, closedSaves } = useJobsStore();

  const [mounted, setMounted] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => { setMounted(true); }, []);

  // No unread count on the bell or the Alerts item: there is no real
  // notification feed yet, so a number there would be invented. Add one back
  // when a feed lands.

  function onSearch(e: FormEvent) {
    e.preventDefault();
    const q = query.trim();
    router.push(q ? `/jobs?q=${encodeURIComponent(q)}` : '/jobs');
  }

  // Count unique ids: stores written before addApplication was idempotent
  // can hold duplicate rows.
  const appsCount = new Set(applications.map((a) => a.id)).size;
  const savedCount = savedJobIds.length - closedSaves.length;

  const menu: NavItem[] = [
    { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/jobs', label: 'Browse jobs', icon: Search },
    { href: '/saved', label: 'Saved jobs', icon: Bookmark, badge: savedCount || undefined },
    { href: '/applications', label: 'Applications', icon: ClipboardList, badge: appsCount || undefined },
  ];
  // Settings merged into /profile (the /settings route redirects there),
  // so Profile is the single account/settings entry.
  const account: NavItem[] = [
    { href: '/profile', label: 'Profile & settings', icon: User },
    { href: '/alerts', label: 'Alerts', icon: Bell },
  ];

  const isActive = (href: string) =>
    pathname === href || (href !== '/jobs' && pathname.startsWith(href + '/'));

  const renderNav = (items: NavItem[]) =>
    items.map(({ href, label, icon: Icon, badge, ai }) => (
      <Link key={href} href={href} className={cn('nav-item', isActive(href) && 'active')} aria-current={isActive(href) ? 'page' : undefined}>
        <Icon aria-hidden="true" />
        <span>{label}</span>
        {ai && <AIBadge size="sm" className="nav-ai" />}
        {badge != null && <span className="nbadge">{badge}</span>}
      </Link>
    ));

  const displayName = user?.name || user?.email || 'Member';
  const planLabel = user?.plan === 'daily' ? 'Day Pass' :
                    user?.plan === 'pro'   ? 'Pro' :
                    user?.plan === 'admin' ? 'Admin' : 'Free';
  const isDark = mounted && theme === 'dark';

  return (
    <div className="member-shell">
      <header className="member-topbar">
        <Link href="/dashboard" className="member-brand" aria-label="RiveTalent AI dashboard">
          {/* Full lockup above 380px; the mark alone below that, where the
              lockup and the three icons can't share a row. */}
          <Logo title="" className="member-brand-wordmark h-5 sm:h-[22px] max-[380px]:hidden" />
          <LogoMark title="" className="hidden h-6 max-[380px]:block" />
        </Link>

        <form className="member-topsearch" onSubmit={onSearch} role="search">
          <div className="member-search-box">
            <Search aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search remote jobs…"
              aria-label="Search remote jobs"
            />
          </div>
        </form>

        <div className="member-topright">
          {/* Rendered from the first paint so the bar doesn't shift; the icon
              and pressed state wait for mount (the theme is unknown on the
              server). */}
          <button
            type="button"
            className="tb-ico"
            aria-label="Toggle dark mode"
            aria-pressed={mounted ? theme === 'dark' : undefined}
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          >
            {mounted ? (isDark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />) : <span className="h-[19px] w-[19px]" />}
          </button>
          <Link href="/alerts" className="tb-ico" aria-label="Alerts" aria-current={isActive('/alerts') ? 'page' : undefined}>
            <Bell aria-hidden="true" />
          </Link>

          <span className="tb-sep" aria-hidden="true" />
          <div className="tb-account">
            <span className="tb-name">{user?.name || 'Member'}</span>
            {/* Plan only once the session is confirmed, so a previous
                login's persisted plan can't flash here. */}
            {hydrated && user && (
              <Badge tone={user.plan === 'free' ? 'neutral' : 'primary'} size="sm">{planLabel}</Badge>
            )}
          </div>
          {user?.avatar ? (
            <Link href="/profile" className="member-avatar-link" aria-label="Your profile">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="tb-avatar" src={user.avatar} alt={displayName} width={34} height={34} />
            </Link>
          ) : (
            <Link href="/profile" className="tb-avatar-fallback" aria-label="Your profile">
              <span className="tb-avatar-initials bg-navy text-white dark:bg-brand-600" aria-hidden="true">
                {getInitials(displayName)}
              </span>
            </Link>
          )}
        </div>
      </header>

      <div className="member-body">
        <nav className="member-sidebar" aria-label="Member navigation">
          <div className="nav-label">Job search</div>
          {renderNav(menu)}
          <div className="nav-label">Career tools</div>
          {renderNav(TOOLS)}
          <div className="nav-label">Account</div>
          {renderNav(account)}

          {/* Free members: what a plan unlocks, with prices from the billing
              config. Shown once the session is confirmed so a stale
              persisted plan can't flash it for a paying member. */}
          {hydrated && user?.plan === 'free' && (
            <div className="member-upgrade">
              <div className="member-upgrade-head">
                <span className="member-upgrade-ic" aria-hidden="true"><Zap /></span>
                <p className="member-upgrade-title">Unlock apply links</p>
              </div>
              <p className="member-upgrade-text">
                Day Pass ({PLAN_PRICE.dayPass}): apply links and contact emails for{' '}
                {DAY_PASS_APPLICATIONS} applications. Pro adds employer names and job alerts.
              </p>
              <Link href="/pricing" className="member-upgrade-cta">
                See plans
              </Link>
            </div>
          )}

          <div className="member-sidebar-footer">
            <button type="button" className="nav-item" onClick={() => void signOutAndLeave('/login')}>
              <LogOut aria-hidden="true" />
              <span>Log out</span>
            </button>
          </div>
        </nav>

        <div className="member-content">
          {hydrated && user?.suspended && (
            <Container className="pt-6 print:hidden">
              <InlineAlert tone="danger" title="Your account is suspended">
                You can see your saved jobs and applications, but you can’t apply, upload a CV or use the AI tools. If you think this
                is a mistake, <Link href="/contact" className="font-semibold underline underline-offset-4">write to us</Link>.
              </InlineAlert>
            </Container>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}
