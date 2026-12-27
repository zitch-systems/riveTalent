'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { House, BriefcaseBusiness, BookmarkCheck, ClipboardCheck, CircleUserRound } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuthStore, useJobsStore } from '@/lib/store';

// Five tabs — Settings merged into Profile (/settings now redirects there).
// Six tabs left each cell only ~65px at 390px, which is what made the bar
// read as misaligned/cramped; five gives every tab ~78px of breathing room.
const NAV = [
  { href: '/',             icon: House,              label: 'Home'     },
  { href: '/jobs',         icon: BriefcaseBusiness,  label: 'Jobs'     },
  { href: '/saved',        icon: BookmarkCheck,      label: 'Saved'    },
  { href: '/applications', icon: ClipboardCheck,     label: 'Applied'  },
  { href: '/profile',      icon: CircleUserRound,    label: 'Profile'  },
];

export function BottomNav() {
  const pathname = usePathname();
  const { isLoggedIn, hydrated } = useAuthStore();
  const { savedJobIds } = useJobsStore();

  // This is the consumer app's mobile tab bar. It renders on every consumer
  // route (mobile only — `md:hidden`): the public/marketing pages AND the
  // signed-in member pages (/dashboard, /profile, /saved, …), which reserve
  // its footprint via .member-content padding in member.css and hide their own
  // top rail on phones so this is the single, consistent bottom nav.
  //
  // It does NOT belong on the internal /admin and /agent portals — those are
  // self-contained with their own full navigation (admin has a sidebar + its
  // own mobile nav strip; agent has its own top bar), and they don't reserve
  // this bar's footprint, so it would overlap their content. Suppress it there.
  if (pathname.startsWith('/admin') || pathname === '/agent' || pathname.startsWith('/agent/')) {
    return null;
  }

  return (
    <nav
      className="glass-nav fixed bottom-0 left-0 right-0 z-50 grid grid-cols-5 border-t border-line pb-safe md:hidden"
      aria-label="Mobile navigation"
    >
      {NAV.map(({ href, icon: Icon, label }) => {
        const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
        // Gate the badge on `hydrated` so the SSR pass (where Zustand
        // persist hasn't run yet) and the first client paint produce
        // the same HTML. Without this the badge text-node count
        // differed between server (no badge) and client-after-persist
        // (with badge), tripping React #418 on every page load.
        const showBadge = hydrated
          && href === '/saved'
          && isLoggedIn()
          && savedJobIds.length > 0;
        return (
          <Link key={href} href={href} aria-current={active ? 'page' : undefined} className={cn('bottom-nav-item relative', active && 'active')}>
            {active && <span className="absolute top-0 h-[3px] w-8 rounded-b-full bg-primary" aria-hidden="true" />}
            <div className="relative">
              <Icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.2 : 1.8} />
              {showBadge && (
                <span className="absolute -right-2 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[9px] font-bold text-white ring-2 ring-surface">
                  {savedJobIds.length > 9 ? '9+' : savedJobIds.length}
                </span>
              )}
            </div>
            <span className={cn('text-[10.5px]', active ? 'font-semibold' : 'font-medium')}>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
