'use client';
// components/layout/RouteProgress.tsx
//
// A thin line along the top edge while the next page is on its way. Links in
// view are fetched ahead, so a tap normally opens the page at once and the line
// never shows. It appears when a tap beats that fetch on a slow connection.
//
// It stands in for a site-wide app/loading.tsx, which would also cover every
// first visit: React then paints the loading screen before a page that was
// ready all along. Loading screens belong next to the routes that need one.
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { NAVIGATION_EVENT } from '@/lib/navigation-event';

const WAIT_MS = 120;       // so quick changes stay quiet
const GIVE_UP_MS = 12_000; // so a failed one doesn't leave the line behind

export function RouteProgress() {
  const pathname = usePathname();
  // The page being left, while its replacement loads.
  const [leaving, setLeaving] = useState<string | null>(null);

  useEffect(() => {
    let wait = 0;
    let giveUp = 0;
    const onNavigation = (e: Event) => {
      const from = window.location.pathname;
      const to = new URL((e as CustomEvent<string>).detail, window.location.href).pathname;
      window.clearTimeout(wait);
      window.clearTimeout(giveUp);
      if (to === from) return;
      // Timers also step out of the router's transition. State set inside it
      // would only show up together with the new page.
      wait = window.setTimeout(() => {
        if (window.location.pathname === from) setLeaving(from);
      }, WAIT_MS);
      giveUp = window.setTimeout(() => setLeaving(null), GIVE_UP_MS);
    };
    window.addEventListener(NAVIGATION_EVENT, onNavigation);
    return () => {
      window.removeEventListener(NAVIGATION_EVENT, onNavigation);
      window.clearTimeout(wait);
      window.clearTimeout(giveUp);
    };
  }, []);

  // Arrived: forget the old page, or going back to it would show the line.
  if (leaving !== null && leaving !== pathname) setLeaving(null);

  return leaving === pathname ? <div className="rt-progress print:hidden" aria-hidden="true" /> : null;
}
