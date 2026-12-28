'use client';
// components/layout/BottomNav.tsx
//
// The phone tab bar (md:hidden). It is role-aware:
//   visitors  Home · Jobs · Rive AI · Courses · Guides · Log in
//   members   Home (/dashboard) · Jobs · Rive AI · Courses · Applied · Profile
// Rive AI opens /rive-ai, which leads to every tool, saved jobs and alerts:
// the member sidebar is hidden below 768px.
//
// It renders on public pages and on the signed-in member pages (member.css
// reserves its footprint there). It stays off the /admin and /agent portals,
// which have their own navigation, and off the auth callback and the
// payment-return screen. Log in and sign up keep it, so a visitor is never
// stuck on a form with no way back.
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSyncExternalStore, type ComponentType } from 'react';
import { House, BriefcaseBusiness, GraduationCap, BookOpen, LogIn, ClipboardCheck, CircleUserRound } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/lib/store';
import { isMemberRoute } from '@/lib/member-routes';
import { LogoMark } from '@/components/brand/Logo';
import { CAREER_TOOL_PREFIXES, RESOURCE_PREFIXES, RIVE_HREF, matchesAny, matchesPrefix, isTabBarHidden } from './nav-config';

const noopSubscribe = () => () => {};

type TabIcon = ComponentType<{ className?: string; strokeWidth?: string | number }>;
type Tab = { href: string; label: string; icon: TabIcon; match: (p: string) => boolean };

/** Rive AI wears the product's own mark. */
const RiveIcon: TabIcon = ({ className }) => <LogoMark title="" className={className} />;

const RIVE_TAB: Tab = { href: RIVE_HREF, label: 'Rive AI', icon: RiveIcon, match: p => matchesAny(p, CAREER_TOOL_PREFIXES) };
const COURSES_TAB: Tab = { href: '/courses', label: 'Courses', icon: GraduationCap, match: p => matchesPrefix(p, '/courses') };

const VISITOR_TABS: Tab[] = [
  { href: '/',          label: 'Home',   icon: House,             match: p => p === '/' },
  { href: '/jobs',      label: 'Jobs',   icon: BriefcaseBusiness, match: p => matchesPrefix(p, '/jobs') },
  RIVE_TAB,
  COURSES_TAB,
  { href: '/resources', label: 'Guides', icon: BookOpen,          match: p => matchesAny(p, RESOURCE_PREFIXES) },
  { href: '/login',     label: 'Log in', icon: LogIn,             match: p => matchesAny(p, ['/login', '/register', '/forgot-password', '/reset-password']) },
];

const MEMBER_TABS: Tab[] = [
  { href: '/dashboard',    label: 'Home',    icon: House,             match: p => matchesPrefix(p, '/dashboard') },
  // Saved jobs live with the jobs: the Saved screen keeps the Jobs tab lit.
  { href: '/jobs',         label: 'Jobs',    icon: BriefcaseBusiness, match: p => matchesPrefix(p, '/jobs') || matchesPrefix(p, '/saved') },
  RIVE_TAB,
  COURSES_TAB,
  { href: '/applications', label: 'Applied', icon: ClipboardCheck,    match: p => matchesPrefix(p, '/applications') },
  { href: '/profile',      label: 'Profile', icon: CircleUserRound,   match: p => matchesAny(p, ['/profile', '/settings', '/alerts']) },
];

export function BottomNav() {
  const pathname = usePathname() ?? '/';
  // true only on the client; the persisted session is unknown on the server
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const { isLoggedIn } = useAuthStore();

  if (isTabBarHidden(pathname)) return null;

  // Member pages imply a session, so they render member tabs from the first
  // paint; public pages switch once the persisted session is read.
  const signedIn = isMemberRoute(pathname) || (mounted && isLoggedIn());
  const tabs = signedIn ? MEMBER_TABS : VISITOR_TABS;

  return (
    <nav
      aria-label="Mobile navigation"
      className="glass-nav fixed bottom-0 left-0 right-0 z-50 grid grid-cols-6 border-t border-line pb-safe print:hidden md:hidden"
    >
      {tabs.map(({ href, label, icon, match }) => {
        const active = match(pathname);
        return (
          <Link key={href} href={href} aria-current={active ? 'page' : undefined} className={cn('bottom-nav-item', active && 'active')}>
            <TabInner icon={icon} label={label} active={active} />
          </Link>
        );
      })}
    </nav>
  );
}

function TabInner({ icon: Icon, label, active }: { icon: TabIcon; label: string; active: boolean }) {
  return (
    <>
      <span
        className={cn(
          'grid h-7 w-12 place-items-center rounded-full transition-colors duration-200',
          active && 'bg-primary-soft',
        )}
        aria-hidden="true"
      >
        <Icon className="h-[21px] w-[21px]" strokeWidth={active ? 2.2 : 1.8} />
      </span>
      <span className={cn('whitespace-nowrap text-[12px] leading-none max-[359px]:tracking-[-0.03em]', active ? 'font-semibold' : 'font-medium')}>{label}</span>
    </>
  );
}
